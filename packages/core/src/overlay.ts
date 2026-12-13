const SVG_NS = "http://www.w3.org/2000/svg";

export interface CutoutOptions {
  padding: number;
  radius: number;
  allowInteraction: boolean;
}

function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  return [
    `M${x + rr},${y}`,
    `h${w - 2 * rr}`,
    `a${rr},${rr} 0 0 1 ${rr},${rr}`,
    `v${h - 2 * rr}`,
    `a${rr},${rr} 0 0 1 -${rr},${rr}`,
    `h-${w - 2 * rr}`,
    `a${rr},${rr} 0 0 1 -${rr},-${rr}`,
    `v-${h - 2 * rr}`,
    `a${rr},${rr} 0 0 1 ${rr},-${rr}`,
    "z",
  ].join("");
}

export class Overlay {
  readonly element: SVGSVGElement;
  private path: SVGPathElement;
  private blocker: HTMLDivElement;
  private target: Element | null = null;
  private cutout: CutoutOptions = { padding: 0, radius: 0, allowInteraction: false };
  private onResize = () => this.refresh();

  constructor(
    private root: HTMLElement,
    opacity: number,
    zIndex: number,
    onClick: () => void,
  ) {
    this.element = document.createElementNS(SVG_NS, "svg");
    this.element.setAttribute("class", "st-overlay");
    this.element.setAttribute("aria-hidden", "true");
    this.element.style.zIndex = String(zIndex);
    this.element.style.setProperty("--st-overlay-opacity", String(opacity));

    this.path = document.createElementNS(SVG_NS, "path");
    this.path.setAttribute("class", "st-overlay__path");
    this.path.setAttribute("fill-rule", "evenodd");
    this.path.addEventListener("click", onClick);
    this.element.appendChild(this.path);

    this.blocker = document.createElement("div");
    this.blocker.className = "st-blocker";
    this.blocker.style.zIndex = String(zIndex);

    this.root.appendChild(this.element);
    this.root.appendChild(this.blocker);
    window.addEventListener("resize", this.onResize);
    requestAnimationFrame(() => this.element.classList.add("st-overlay--visible"));
  }

  update(target: Element | null, cutout: CutoutOptions): void {
    this.target = target;
    this.cutout = cutout;
    this.refresh();
  }

  refresh(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.element.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    let d = `M0,0H${vw}V${vh}H0Z`;
    if (this.target) {
      const rect = this.target.getBoundingClientRect();
      const { padding, radius, allowInteraction } = this.cutout;
      const x = rect.left - padding;
      const y = rect.top - padding;
      const w = rect.width + padding * 2;
      const h = rect.height + padding * 2;
      d += roundedRect(x, y, w, h, radius);
      Object.assign(this.blocker.style, {
        display: allowInteraction ? "none" : "block",
        left: `${x}px`,
        top: `${y}px`,
        width: `${w}px`,
        height: `${h}px`,
      });
    } else {
      this.blocker.style.display = "none";
    }
    this.path.setAttribute("d", d);
  }

  destroy(): void {
    window.removeEventListener("resize", this.onResize);
    this.element.remove();
    this.blocker.remove();
  }
}
