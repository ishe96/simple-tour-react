import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { createTour } from "simple-tour-core";
import { DefaultStep } from "./DefaultStep";
import { TourContext } from "./context";
import type { ReactTourStep, StepRenderProps, TourProviderProps } from "./types";

export function TourProvider({
  children,
  steps,
  autoStart = false,
  stepComponent: StepComponent = DefaultStep,
  ...options
}: TourProviderProps) {
  const [tour] = useState(() =>
    createTour<ReactNode>({ ...options, steps, renderContent: "external" }),
  );

  useEffect(() => {
    tour.setOptions({ ...options, steps, renderContent: "external" });
  });

  useEffect(() => {
    if (autoStart) void tour.start();
    return () => tour.destroy();
  }, [tour, autoStart]);

  const state = useSyncExternalStore(tour.subscribe, tour.getState, tour.getState);
  const step: ReactTourStep | null =
    state.index >= 0 ? (steps[state.index] ?? (state.step as ReactTourStep | null)) : null;

  let portal: ReactNode = null;
  if (state.status === "running" && state.container && step) {
    const props: StepRenderProps = {
      step,
      index: state.index,
      total: state.total,
      isFirst: state.index === 0,
      isLast: state.index === state.total - 1,
      ids: state.ids,
      labels: tour.labels,
      showProgress: options.showProgress ?? true,
      showClose: options.showClose ?? true,
      tour,
      next: () => void tour.next(),
      back: () => void tour.back(),
      complete: tour.complete,
      cancel: tour.cancel,
      goTo: (at) => void tour.goTo(at),
    };
    portal = createPortal(
      step.render ? step.render(props) : <StepComponent {...props} />,
      state.container,
      step.id,
    );
  }

  return (
    <TourContext.Provider value={tour}>
      {children}
      {portal}
    </TourContext.Provider>
  );
}
