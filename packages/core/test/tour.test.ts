import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTour, memoryStorageAdapter } from "../src";
import type { TourStep } from "../src";

const steps: TourStep[] = [
  { id: "welcome", title: "Welcome", content: "Hello there" },
  { id: "balance", target: "#balance", title: "Balance", content: "Your balance" },
  { id: "send", target: "#send", title: "Send", content: "Send money" },
];

const tooltip = () => document.querySelector<HTMLElement>(".st-tooltip");
const title = () => document.querySelector(".st-title")?.textContent;

beforeEach(() => {
  document.body.innerHTML = `<div id="balance">N$ 100</div><button id="send">Send</button>`;
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("createTour", () => {
  it("renders the first step as an accessible dialog", async () => {
    const tour = createTour({ steps });
    await tour.start();
    const dialog = tooltip();
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("role")).toBe("dialog");
    expect(dialog?.getAttribute("aria-labelledby")).toBe(tour.getState().ids.title);
    expect(title()).toBe("Welcome");
    expect(document.querySelector(".st-progress")?.textContent).toBe("1 of 3");
    expect(document.querySelector(".st-overlay")).not.toBeNull();
  });

  it("moves forward, back and completes", async () => {
    const onComplete = vi.fn();
    const onStepChange = vi.fn();
    const tour = createTour({ steps, onComplete, onStepChange });
    await tour.start();
    await tour.next();
    expect(title()).toBe("Balance");
    expect(tour.getState().target).toBe(document.querySelector("#balance"));
    await tour.back();
    expect(title()).toBe("Welcome");
    await tour.goTo("send");
    expect(title()).toBe("Send");
    expect(document.querySelector(".st-button--primary")?.textContent).toBe("Done");
    await tour.next();
    expect(tour.getState().status).toBe("completed");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onStepChange).toHaveBeenCalledTimes(4);
    expect(tooltip()).toBeNull();
    expect(document.querySelector(".st-overlay")).toBeNull();
  });

  it("cancels on Escape and handles arrow keys", async () => {
    const onCancel = vi.fn();
    const tour = createTour({ steps, onCancel });
    await tour.start();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    await vi.waitFor(() => expect(title()).toBe("Balance"));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(tour.getState().status).toBe("cancelled");
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
  });

  it("skips steps whose target is missing when asked to", async () => {
    const onError = vi.fn();
    const tour = createTour({
      steps: [steps[0] as TourStep, { id: "ghost", target: "#nope" }, steps[2] as TourStep],
      onTargetMissing: "skip",
      onError,
    });
    await tour.start();
    await tour.next();
    expect(title()).toBe("Send");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "TARGET_NOT_FOUND" }));
  });

  it("centers the step when the target is missing by default", async () => {
    const tour = createTour({ steps: [{ id: "ghost", target: "#nope", title: "Ghost" }] });
    await tour.start();
    expect(tooltip()?.classList.contains("st-tooltip--center")).toBe(true);
  });

  it("waits for targets that render later", async () => {
    const tour = createTour({
      steps: [{ id: "late", target: "#late", title: "Late", waitFor: 500 }],
    });
    const started = tour.start();
    setTimeout(() => {
      const el = document.createElement("div");
      el.id = "late";
      document.body.appendChild(el);
    }, 20);
    await started;
    expect(tour.getState().target?.id).toBe("late");
  });

  it("respects storage and force", async () => {
    const storage = memoryStorageAdapter();
    const tour = createTour({ id: "dashboard", steps, storage });
    await tour.start();
    tour.complete();
    expect(await storage.get("simple-tour:dashboard")).toBe("completed");
    expect(await tour.start()).toBe(false);
    expect(await tour.start({ force: true })).toBe(true);
  });

  it("leaves content empty in external render mode", async () => {
    const tour = createTour({ steps, renderContent: "external" });
    await tour.start();
    const container = tour.getState().container;
    expect(container).not.toBeNull();
    expect(container?.childElementCount).toBe(0);
  });

  it("runs async beforeShow hooks before showing", async () => {
    const order: string[] = [];
    const tour = createTour({
      steps: [
        {
          id: "a",
          title: "A",
          beforeShow: async () => {
            await new Promise((r) => setTimeout(r, 10));
            order.push("before");
          },
          afterShow: () => order.push("after"),
        },
      ],
    });
    await tour.start();
    expect(order).toEqual(["before", "after"]);
  });
});
