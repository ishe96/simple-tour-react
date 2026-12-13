import type {
  StepButton,
  StepContent,
  TourController,
  TourIds,
  TourLabels,
  TourStep,
} from "./types";

export interface RenderContext {
  step: TourStep<StepContent>;
  index: number;
  total: number;
  ids: TourIds;
  labels: TourLabels;
  showProgress: boolean;
  showClose: boolean;
  controller: TourController;
}

export function defaultButtons(index: number, total: number, labels: TourLabels): StepButton[] {
  const buttons: StepButton[] = [];
  if (index > 0) buttons.push({ label: labels.back, action: "back", variant: "secondary" });
  const isLast = index === total - 1;
  buttons.push({
    label: isLast ? labels.done : labels.next,
    action: isLast ? "complete" : "next",
    variant: "primary",
  });
  return buttons;
}

export function runButtonAction(button: StepButton, controller: TourController): void {
  if (typeof button.action === "function") {
    button.action(controller);
    return;
  }
  controller[button.action]();
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

export function createTooltipShell(ids: TourIds, zIndex: number) {
  const tooltip = el("div", "st-tooltip", {
    id: ids.dialog,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": ids.title,
    "aria-describedby": ids.content,
    tabindex: "-1",
  });
  tooltip.style.zIndex = String(zIndex + 1);
  const arrowEl = el("div", "st-arrow");
  const body = el("div", "st-body");
  tooltip.append(arrowEl, body);
  return { tooltip, arrowEl, body };
}

export function renderDefaultContent(body: HTMLElement, ctx: RenderContext): void {
  const { step, index, total, ids, labels, controller } = ctx;
  body.replaceChildren();

  const header = el("div", "st-header");
  const title = el("h2", "st-title", { id: ids.title });
  title.textContent = step.title ?? "";
  header.appendChild(title);

  if (step.showClose ?? ctx.showClose) {
    const close = el("button", "st-close", { type: "button", "aria-label": labels.close });
    close.textContent = "×";
    close.addEventListener("click", () => controller.cancel());
    header.appendChild(close);
  }
  body.appendChild(header);

  const content = el("div", "st-content", { id: ids.content });
  if (typeof step.content === "string") content.textContent = step.content;
  else if (step.content) content.appendChild(step.content);
  body.appendChild(content);

  const footer = el("div", "st-footer");
  const progress = el("span", "st-progress");
  if (ctx.showProgress) progress.textContent = labels.progress(index + 1, total);
  footer.appendChild(progress);

  const actions = el("div", "st-actions");
  for (const button of step.buttons ?? defaultButtons(index, total, labels)) {
    const node = el("button", `st-button st-button--${button.variant ?? "secondary"}`, {
      type: "button",
    });
    node.textContent = button.label;
    node.addEventListener("click", () => runButtonAction(button, controller));
    actions.appendChild(node);
  }
  footer.appendChild(actions);
  body.appendChild(footer);
}
