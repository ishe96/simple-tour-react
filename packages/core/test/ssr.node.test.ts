import { describe, expect, it } from "vitest";
import { createTour } from "../src";

describe("server environment", () => {
  it("imports and constructs without touching the DOM", async () => {
    expect(typeof window).toBe("undefined");
    const tour = createTour({ steps: [{ id: "a", title: "A" }] });
    expect(tour.getState().status).toBe("idle");
    expect(await tour.start()).toBe(false);
  });
});
