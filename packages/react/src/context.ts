import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Tour } from "simple-tour-core";

export const TourContext = createContext<Tour<ReactNode> | null>(null);

export function useTourInstance(): Tour<ReactNode> {
  const tour = useContext(TourContext);
  if (!tour) throw new Error("simple-tour-react: hooks must be used inside <TourProvider>.");
  return tour;
}
