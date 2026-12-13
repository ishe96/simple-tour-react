import {
  type Placement,
  arrow,
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
} from "@floating-ui/dom";

const STATIC_SIDE: Record<string, string> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
};

export interface PositionOptions {
  placement: Placement;
  offset: number;
  arrowEl: HTMLElement | null;
  onUpdate?: () => void;
}

export function attachTooltip(
  reference: Element,
  floating: HTMLElement,
  options: PositionOptions,
): () => void {
  floating.classList.remove("st-tooltip--center");
  return autoUpdate(reference, floating, () => {
    options.onUpdate?.();
    computePosition(reference, floating, {
      strategy: "fixed",
      placement: options.placement,
      middleware: [
        offset(options.offset),
        flip({ padding: 8 }),
        shift({ padding: 8 }),
        ...(options.arrowEl ? [arrow({ element: options.arrowEl, padding: 10 })] : []),
      ],
    }).then(({ x, y, placement, middlewareData }) => {
      floating.style.left = `${x}px`;
      floating.style.top = `${y}px`;
      floating.dataset.placement = placement;
      const arrowData = middlewareData.arrow;
      if (options.arrowEl && arrowData) {
        const side = placement.split("-")[0] as string;
        Object.assign(options.arrowEl.style, {
          display: "block",
          left: arrowData.x != null ? `${arrowData.x}px` : "",
          top: arrowData.y != null ? `${arrowData.y}px` : "",
          right: "",
          bottom: "",
          [STATIC_SIDE[side] as string]: "-6px",
        });
      }
    });
  });
}

export function centerTooltip(floating: HTMLElement, arrowEl: HTMLElement | null): () => void {
  floating.classList.add("st-tooltip--center");
  floating.style.left = "";
  floating.style.top = "";
  floating.dataset.placement = "center";
  if (arrowEl) arrowEl.style.display = "none";
  return () => floating.classList.remove("st-tooltip--center");
}
