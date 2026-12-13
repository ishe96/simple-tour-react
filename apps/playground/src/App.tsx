import { useMemo, useState } from "react";
import {
  type ReactTourStep,
  TourProvider,
  localStorageAdapter,
  useTour,
  useTourEvent,
} from "simple-tour-react";

function Dashboard({ theme, onToggleTheme }: { theme: string; onToggleTheme: () => void }) {
  const { start, isActive, index, total } = useTour();
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const push = (text: string) =>
    setLog((l) => [{ id: (l[0]?.id ?? 0) + 1, text }, ...l].slice(0, 6));
  useTourEvent("show", ({ step }) => push(`show: ${step.id}`));
  useTourEvent("complete", () => push("completed"));
  useTourEvent("cancel", () => push("cancelled"));

  return (
    <div className="page">
      <header className="topbar">
        <strong data-tour="logo">AcmePay</strong>
        <nav>
          <a href="#overview">Overview</a>
          <a href="#payments" data-tour="payments-nav">
            Payments
          </a>
          <a href="#settings">Settings</a>
        </nav>
        <button type="button" data-tour="theme" onClick={onToggleTheme}>
          Theme: {theme}
        </button>
      </header>

      <main className="grid">
        <section className="card" data-tour="balance">
          <h3>Balance</h3>
          <p className="big">N$ 12,480.00</p>
        </section>
        <section className="card">
          <h3>Monthly spend</h3>
          <p className="big">N$ 3,215.40</p>
        </section>
        <section className="card" data-tour="send">
          <h3>Quick actions</h3>
          <button type="button" className="primary">
            Send money
          </button>
        </section>
        <section className="card wide">
          <h3>Tour controls</h3>
          <div className="row">
            <button type="button" className="primary" onClick={() => start({ force: true })}>
              Start tour
            </button>
            <button type="button" onClick={() => start({ at: "send", force: true })}>
              Jump to "send"
            </button>
            <span>{isActive ? `Step ${index + 1} of ${total}` : "Tour idle"}</span>
          </div>
          <ul className="log">
            {log.map((entry) => (
              <li key={entry.id}>{entry.text}</li>
            ))}
          </ul>
        </section>
        <div className="spacer" />
        <section className="card wide" data-tour="footer">
          <h3>Far down the page</h3>
          <p>The tour scrolls this into view before showing the step.</p>
        </section>
      </main>
    </div>
  );
}

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const storage = useMemo(() => localStorageAdapter(), []);

  const steps = useMemo<ReactTourStep[]>(
    () => [
      {
        id: "welcome",
        title: "Welcome to AcmePay",
        content: "A quick tour of your dashboard. Use the arrow keys or the buttons below.",
      },
      {
        id: "balance",
        target: "[data-tour=balance]",
        title: "Your balance",
        content: "Your available funds update in real time.",
        placement: "right",
      },
      {
        id: "send",
        target: "[data-tour=send]",
        title: "Send money",
        content: "Try clicking the button. Interaction is allowed on this step.",
        placement: "left",
        allowInteraction: true,
      },
      {
        id: "custom",
        target: "[data-tour=theme]",
        placement: "bottom-end",
        render: ({ ids, next, back, index, total }) => (
          <div className="custom-step">
            <span className="badge">Custom render</span>
            <h2 id={ids.title}>Make it yours</h2>
            <p id={ids.content}>
              This step is rendered by your own React component. Step {index + 1} of {total}.
            </p>
            <div className="row">
              <button type="button" onClick={back}>
                Back
              </button>
              <button type="button" className="primary" onClick={next} data-autofocus>
                Continue
              </button>
            </div>
          </div>
        ),
      },
      {
        id: "late",
        target: "[data-tour=late]",
        waitFor: 300,
        onTargetMissing: "skip",
        title: "Skipped",
        content: "This target never appears, so the step is skipped.",
      },
      {
        id: "footer",
        target: "[data-tour=footer]",
        title: "Scrolling",
        content: "Targets below the fold are scrolled into view first.",
        placement: "top",
      },
    ],
    [],
  );

  return (
    <div data-theme={theme}>
      <TourProvider id="dashboard-v1" steps={steps} storage={storage} autoStart>
        <Dashboard
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        />
      </TourProvider>
    </div>
  );
}
