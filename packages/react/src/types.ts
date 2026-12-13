import type { ComponentType, ReactNode } from "react";
import type {
  TourController,
  TourIds,
  TourLabels,
  TourOptions,
  TourStatus,
  TourStep,
} from "simple-tour-core";

export interface StepRenderProps {
  step: ReactTourStep;
  index: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
  ids: TourIds;
  labels: TourLabels;
  showProgress: boolean;
  showClose: boolean;
  tour: TourController;
  next: () => void;
  back: () => void;
  complete: () => void;
  cancel: () => void;
  goTo: (stepIdOrIndex: number | string) => void;
}

export interface ReactTourStep extends TourStep<ReactNode> {
  render?: (props: StepRenderProps) => ReactNode;
}

export interface TourProviderProps extends Omit<TourOptions<ReactNode>, "steps" | "renderContent"> {
  steps: ReactTourStep[];
  children?: ReactNode;
  autoStart?: boolean;
  stepComponent?: ComponentType<StepRenderProps>;
}

export interface UseTourResult extends TourController {
  status: TourStatus;
  index: number;
  total: number;
  step: ReactTourStep | null;
  isActive: boolean;
}
