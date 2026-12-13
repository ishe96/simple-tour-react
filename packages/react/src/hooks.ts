import { type ReactNode, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { TourEvents } from "simple-tour-core";
import { useTourInstance } from "./context";
import type { ReactTourStep, UseTourResult } from "./types";

export function useTour(): UseTourResult {
  const tour = useTourInstance();
  const state = useSyncExternalStore(tour.subscribe, tour.getState, tour.getState);
  return useMemo(
    () => ({
      status: state.status,
      index: state.index,
      total: state.total,
      step: state.step as ReactTourStep | null,
      isActive: state.status === "running",
      start: tour.start,
      next: tour.next,
      back: tour.back,
      goTo: tour.goTo,
      complete: tour.complete,
      cancel: tour.cancel,
    }),
    [tour, state],
  );
}

export function useTourEvent<K extends keyof TourEvents<ReactNode>>(
  event: K,
  handler: (payload: TourEvents<ReactNode>[K]) => void,
): void {
  const tour = useTourInstance();
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => tour.on(event, (payload) => handlerRef.current(payload)), [tour, event]);
}
