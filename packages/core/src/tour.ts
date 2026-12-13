import { isBrowser, isEditable, scrollToTarget, trapFocus, uid, waitForElement } from "./dom";
import { Emitter } from "./emitter";
import { Overlay } from "./overlay";
import { attachTooltip, centerTooltip } from "./position";
import { createTooltipShell, renderDefaultContent } from "./render";
import type {
  OverlayOptions,
  StartOptions,
  StepContent,
  StepContext,
  TourController,
  TourError,
  TourEvents,
  TourIds,
  TourLabels,
  TourOptions,
  TourState,
  TourStep,
} from "./types";

export const DEFAULT_LABELS: TourLabels = {
  next: "Next",
  back: "Back",
  done: "Done",
  skip: "Skip",
  close: "Close tour",
  progress: (current, total) => `${current} of ${total}`,
};

const DEFAULT_OVERLAY: Required<OverlayOptions> = {
  enabled: true,
  opacity: 0.55,
  padding: 8,
  radius: 8,
  closeOnClick: false,
  allowInteraction: false,
};

type Shell = ReturnType<typeof createTooltipShell>;

export class Tour<C = StepContent> implements TourController {
  private options: TourOptions<C>;
  private state: TourState<C>;
  private readonly ids: TourIds;
  private listeners = new Set<() => void>();
  private emitter = new Emitter<TourEvents<C>>();
  private overlay: Overlay | null = null;
  private shell: Shell | null = null;
  private cleanupPosition: (() => void) | null = null;
  private previousFocus: HTMLElement | null = null;
  private token = 0;

  constructor(options: TourOptions<C>) {
    this.options = options;
    const base = uid();
    this.ids = { dialog: `${base}-dialog`, title: `${base}-title`, content: `${base}-content` };
    this.state = this.idleState();
  }

  get steps(): TourStep<C>[] {
    return this.options.steps;
  }

  get labels(): TourLabels {
    return { ...DEFAULT_LABELS, ...this.options.labels };
  }

  getState = (): TourState<C> => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  on = <K extends keyof TourEvents<C>>(
    event: K,
    handler: (payload: TourEvents<C>[K]) => void,
  ): (() => void) => this.emitter.on(event, handler);

  setOptions = (next: Partial<TourOptions<C>>): void => {
    this.options = { ...this.options, ...next };
    if (next.steps && next.steps.length !== this.state.total) {
      this.setState({
        total: next.steps.length,
        step: this.state.index >= 0 ? (next.steps[this.state.index] ?? null) : null,
      });
    }
  };

  start = async (options: StartOptions = {}): Promise<boolean> => {
    if (!isBrowser() || this.options.steps.length === 0) return false;
    const key = this.storageKey();
    if (key && this.options.storage && !options.force) {
      const seen = await this.options.storage.get(key);
      if (seen) return false;
    }
    const index = this.indexOf(options.at ?? 0);
    if (index < 0) return false;
    if (this.state.status !== "running") {
      this.previousFocus =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      this.mount();
      this.setState({ status: "running", total: this.options.steps.length });
      this.emitter.emit("start", { tour: this });
      this.options.onStart?.(this);
    }
    await this.show(index, 1);
    return true;
  };

  next = async (): Promise<void> => {
    if (this.state.status !== "running") return;
    const index = this.state.index + 1;
    if (index >= this.options.steps.length) {
      this.complete();
      return;
    }
    await this.show(index, 1);
  };

  back = async (): Promise<void> => {
    if (this.state.status !== "running" || this.state.index <= 0) return;
    await this.show(this.state.index - 1, -1);
  };

  goTo = async (stepIdOrIndex: number | string): Promise<void> => {
    if (this.state.status !== "running") {
      await this.start({ at: stepIdOrIndex, force: true });
      return;
    }
    const index = this.indexOf(stepIdOrIndex);
    if (index < 0) return;
    await this.show(index, index >= this.state.index ? 1 : -1);
  };

  complete = (): void => this.finish("completed");

  cancel = (): void => this.finish("cancelled");

  destroy = (): void => {
    if (this.state.status !== "running") return;
    this.teardown();
    this.setState(this.idleState());
  };

  private idleState(): TourState<C> {
    return {
      status: "idle",
      index: -1,
      total: this.options.steps.length,
      step: null,
      target: null,
      container: null,
      ids: this.ids,
    };
  }

  private setState(patch: Partial<TourState<C>>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of [...this.listeners]) listener();
  }

  private get overlayOptions(): Required<OverlayOptions> {
    const value = this.options.overlay;
    if (value === false) return { ...DEFAULT_OVERLAY, enabled: false };
    if (value === true || value === undefined) return DEFAULT_OVERLAY;
    return { ...DEFAULT_OVERLAY, ...value };
  }

  private storageKey(): string | null {
    return this.options.id ? `simple-tour:${this.options.id}` : null;
  }

  private indexOf(at: number | string): number {
    if (typeof at === "number") return at >= 0 && at < this.options.steps.length ? at : -1;
    return this.options.steps.findIndex((step) => step.id === at);
  }

  private isActive(token: number): boolean {
    return token === this.token && this.state.status === "running";
  }

  private reportError(error: TourError): void {
    this.emitter.emit("error", error);
    this.options.onError?.(error);
  }

  private mount(): void {
    const root = this.options.root?.() ?? document.body;
    const zIndex = this.options.zIndex ?? 10000;
    const overlay = this.overlayOptions;
    if (overlay.enabled) {
      this.overlay = new Overlay(root, overlay.opacity, zIndex, () => {
        if (this.overlayOptions.closeOnClick) this.cancel();
      });
    }
    this.shell = createTooltipShell(this.ids, zIndex);
    root.appendChild(this.shell.tooltip);
    document.addEventListener("keydown", this.onKeyDown, true);
  }

  private teardown(): void {
    this.token++;
    this.cleanupPosition?.();
    this.cleanupPosition = null;
    this.overlay?.destroy();
    this.overlay = null;
    this.shell?.tooltip.remove();
    this.shell = null;
    document.removeEventListener("keydown", this.onKeyDown, true);
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  private hideCurrent(): void {
    const { step, index } = this.state;
    if (!step) return;
    const ctx: StepContext<C> = { tour: this, step, index };
    step.beforeHide?.(ctx);
    this.emitter.emit("hide", ctx);
  }

  private finish(status: "completed" | "cancelled"): void {
    if (this.state.status !== "running") return;
    const { step, index } = this.state;
    this.hideCurrent();
    this.teardown();
    this.setState({ status, index: -1, step: null, target: null, container: null });
    const key = this.storageKey();
    if (key && this.options.storage) {
      Promise.resolve(this.options.storage.set(key, status)).catch(() => undefined);
    }
    if (status === "completed") {
      this.emitter.emit("complete", { tour: this });
      this.options.onComplete?.(this);
    } else {
      this.emitter.emit("cancel", { tour: this, step });
      this.options.onCancel?.(step ? { tour: this, step, index } : null);
    }
  }

  private async show(index: number, direction: 1 | -1): Promise<void> {
    const step = this.options.steps[index];
    if (!step) return;
    const token = ++this.token;
    const ctx: StepContext<C> = { tour: this, step, index };
    if (this.state.index !== index) this.hideCurrent();

    try {
      await step.beforeShow?.(ctx);
    } catch (cause) {
      this.reportError({
        code: "HOOK_FAILED",
        stepId: step.id,
        message: `beforeShow failed for step "${step.id}"`,
        cause,
      });
    }
    if (!this.isActive(token)) return;

    let target: Element | null = null;
    if (step.target) {
      target = await waitForElement(step.target, step.waitFor ?? this.options.waitFor ?? 0);
      if (!this.isActive(token)) return;
      if (!target) {
        this.reportError({
          code: "TARGET_NOT_FOUND",
          stepId: step.id,
          message: `Target for step "${step.id}" was not found`,
        });
        const behavior = step.onTargetMissing ?? this.options.onTargetMissing ?? "center";
        if (behavior === "stop") {
          this.cancel();
          return;
        }
        if (behavior === "skip") {
          const nextIndex = index + direction;
          if (nextIndex < 0 || nextIndex >= this.options.steps.length) this.complete();
          else await this.show(nextIndex, direction);
          return;
        }
      }
    }

    if (target) await scrollToTarget(target, step.scroll);
    if (!this.isActive(token) || !this.shell) return;

    this.render(step, index, target, token);
    this.emitter.emit("show", ctx);
    this.options.onStepChange?.(ctx);
    step.afterShow?.(ctx);
  }

  private render(step: TourStep<C>, index: number, target: Element | null, token: number): void {
    const shell = this.shell as Shell;
    this.cleanupPosition?.();
    this.cleanupPosition = null;

    const overlay = this.overlayOptions;
    const cutout = {
      padding: step.padding ?? overlay.padding,
      radius: step.radius ?? overlay.radius,
      allowInteraction: step.allowInteraction ?? overlay.allowInteraction,
    };
    this.overlay?.update(target, cutout);

    shell.tooltip.className = ["st-tooltip", this.options.className, step.className]
      .filter(Boolean)
      .join(" ");

    if ((this.options.renderContent ?? "default") === "default") {
      renderDefaultContent(shell.body, {
        step: step as unknown as TourStep<StepContent>,
        index,
        total: this.options.steps.length,
        ids: this.ids,
        labels: this.labels,
        showProgress: this.options.showProgress ?? true,
        showClose: this.options.showClose ?? true,
        controller: this,
      });
    }

    this.setState({
      index,
      step,
      target,
      container: shell.body,
      total: this.options.steps.length,
    });

    const showArrow = this.options.arrow ?? true;
    shell.arrowEl.style.display = showArrow && target ? "block" : "none";
    this.cleanupPosition = target
      ? attachTooltip(target, shell.tooltip, {
          placement: step.placement ?? "bottom",
          offset: (step.offset ?? this.options.offset ?? 12) + cutout.padding,
          arrowEl: showArrow ? shell.arrowEl : null,
          onUpdate: () => this.overlay?.refresh(),
        })
      : centerTooltip(shell.tooltip, shell.arrowEl);

    requestAnimationFrame(() => {
      if (!this.isActive(token)) return;
      shell.tooltip.classList.add("st-tooltip--visible");
      this.focusTooltip(shell.tooltip);
    });
  }

  private focusTooltip(tooltip: HTMLElement): void {
    const preferred =
      tooltip.querySelector<HTMLElement>("[data-autofocus]") ??
      tooltip.querySelector<HTMLElement>(".st-button--primary") ??
      tooltip;
    preferred.focus({ preventScroll: true });
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.state.status !== "running" || !this.shell) return;
    if (event.key === "Tab") {
      trapFocus(event, this.shell.tooltip);
      return;
    }
    if (event.key === "Escape" && (this.options.closeOnEscape ?? true)) {
      event.preventDefault();
      this.cancel();
      return;
    }
    if (!(this.options.keyboard ?? true) || isEditable(document.activeElement)) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      void this.next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      void this.back();
    }
  };
}

export function createTour<C = StepContent>(options: TourOptions<C>): Tour<C> {
  return new Tour<C>(options);
}
