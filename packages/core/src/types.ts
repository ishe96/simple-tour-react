import type { Placement } from "@floating-ui/dom";

export type { Placement };

export type StepContent = string | Node;

export type TargetResolver = string | Element | (() => Element | null | undefined);

export type TourStatus = "idle" | "running" | "completed" | "cancelled";

export type MissingTargetBehavior = "skip" | "center" | "stop";

export type ButtonAction = "next" | "back" | "complete" | "cancel";

export interface StepButton {
  label: string;
  action: ButtonAction | ((tour: TourController) => void);
  variant?: "primary" | "secondary" | "ghost";
}

export interface StepContext<C = StepContent> {
  tour: TourController;
  step: TourStep<C>;
  index: number;
}

export interface TourStep<C = StepContent> {
  id: string;
  target?: TargetResolver;
  title?: string;
  content?: C;
  placement?: Placement;
  offset?: number;
  padding?: number;
  radius?: number;
  allowInteraction?: boolean;
  waitFor?: number;
  scroll?: boolean | ScrollIntoViewOptions;
  buttons?: StepButton[];
  showClose?: boolean;
  className?: string;
  onTargetMissing?: MissingTargetBehavior;
  beforeShow?: (ctx: StepContext<C>) => void | Promise<void>;
  afterShow?: (ctx: StepContext<C>) => void;
  beforeHide?: (ctx: StepContext<C>) => void;
  data?: Record<string, unknown>;
}

export interface OverlayOptions {
  enabled?: boolean;
  opacity?: number;
  padding?: number;
  radius?: number;
  closeOnClick?: boolean;
  allowInteraction?: boolean;
}

export interface TourLabels {
  next: string;
  back: string;
  done: string;
  skip: string;
  close: string;
  progress: (current: number, total: number) => string;
}

export interface TourStorage {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
}

export interface TourOptions<C = StepContent> {
  steps: TourStep<C>[];
  id?: string;
  overlay?: boolean | OverlayOptions;
  keyboard?: boolean;
  closeOnEscape?: boolean;
  showProgress?: boolean;
  showClose?: boolean;
  arrow?: boolean;
  offset?: number;
  waitFor?: number;
  zIndex?: number;
  className?: string;
  labels?: Partial<TourLabels>;
  onTargetMissing?: MissingTargetBehavior;
  renderContent?: "default" | "external";
  root?: () => HTMLElement;
  storage?: TourStorage;
  onStart?: (tour: TourController) => void;
  onStepChange?: (ctx: StepContext<C>) => void;
  onComplete?: (tour: TourController) => void;
  onCancel?: (ctx: StepContext<C> | null) => void;
  onError?: (error: TourError) => void;
}

export interface TourIds {
  dialog: string;
  title: string;
  content: string;
}

export interface TourState<C = StepContent> {
  status: TourStatus;
  index: number;
  total: number;
  step: TourStep<C> | null;
  target: Element | null;
  container: HTMLElement | null;
  ids: TourIds;
}

export interface TourError {
  code: "TARGET_NOT_FOUND" | "HOOK_FAILED";
  stepId: string;
  message: string;
  cause?: unknown;
}

export interface StartOptions {
  at?: number | string;
  force?: boolean;
}

export interface TourEvents<C = StepContent> {
  start: { tour: TourController };
  show: StepContext<C>;
  hide: StepContext<C>;
  complete: { tour: TourController };
  cancel: { tour: TourController; step: TourStep<C> | null };
  error: TourError;
}

export interface TourController {
  start(options?: StartOptions): Promise<boolean>;
  next(): Promise<void>;
  back(): Promise<void>;
  goTo(stepIdOrIndex: number | string): Promise<void>;
  complete(): void;
  cancel(): void;
}
