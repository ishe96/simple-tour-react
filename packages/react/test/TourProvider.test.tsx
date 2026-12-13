import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ReactTourStep, TourProvider, useTour } from "../src";

const steps: ReactTourStep[] = [
  { id: "welcome", title: "Welcome", content: <p>Quick tour of your dashboard.</p> },
  { id: "balance", target: "#balance", title: "Your balance", content: "Shows your funds." },
];

function App() {
  const { start, isActive, index } = useTour();
  return (
    <main>
      <div id="balance">N$ 100</div>
      <button type="button" onClick={() => start()}>
        Start tour
      </button>
      <span data-testid="status">{isActive ? `step ${index}` : "inactive"}</span>
    </main>
  );
}

afterEach(cleanup);

describe("TourProvider", () => {
  it("renders steps through a portal and completes", async () => {
    const onComplete = vi.fn();
    render(
      <StrictMode>
        <TourProvider steps={steps} onComplete={onComplete}>
          <App />
        </TourProvider>
      </StrictMode>,
    );
    await act(async () => {
      fireEvent.click(screen.getByText("Start tour"));
    });
    expect(await screen.findByText("Quick tour of your dashboard.")).toBeTruthy();
    expect(screen.getByTestId("status").textContent).toBe("step 0");
    await act(async () => {
      fireEvent.click(screen.getByText("Next"));
    });
    expect(await screen.findByText("Shows your funds.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByText("Done"));
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Shows your funds.")).toBeNull();
    expect(screen.getByTestId("status").textContent).toBe("inactive");
  });

  it("supports a custom render per step", async () => {
    const custom: ReactTourStep[] = [
      {
        id: "custom",
        title: "Custom",
        render: ({ ids, cancel }) => (
          <div>
            <h3 id={ids.title}>My own card</h3>
            <button type="button" onClick={cancel}>
              Not now
            </button>
          </div>
        ),
      },
    ];
    render(
      <TourProvider steps={custom} autoStart>
        <div />
      </TourProvider>,
    );
    expect(await screen.findByText("My own card")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByText("Not now"));
    });
    expect(screen.queryByText("My own card")).toBeNull();
  });

  it("renders on the server without errors", () => {
    const html = renderToString(
      <TourProvider steps={steps}>
        <App />
      </TourProvider>,
    );
    expect(html).toContain("Start tour");
  });
});
