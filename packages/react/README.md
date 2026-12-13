# simple-tour-react

Accessible, customizable product tours and onboarding walkthroughs for React and Next.js. MIT licensed.

- Highlights any element with an SVG cutout overlay
- Smart positioning (flip, shift, arrow) powered by Floating UI
- Waits for late-rendering elements, scrolls targets into view
- Keyboard navigation, focus trap, focus restore, `role="dialog"`, reduced-motion support
- Render steps with the default card, your own component, or a per-step `render` function
- Themeable with CSS variables
- SSR-safe and ready for the Next.js App Router (`"use client"` included)

## Install

```bash
npm i simple-tour-react
```

## Quick start

```tsx
import { TourProvider, useTour, type ReactTourStep } from "simple-tour-react";
import "simple-tour-react/styles.css";

const steps: ReactTourStep[] = [
  { id: "welcome", title: "Welcome", content: "A quick tour of your dashboard." },
  { id: "balance", target: "[data-tour=balance]", title: "Your balance", placement: "right" },
  { id: "send", target: "#send-button", title: "Send money", allowInteraction: true },
];

function StartButton() {
  const { start, isActive } = useTour();
  return (
    <button type="button" onClick={() => start()} disabled={isActive}>
      Show me around
    </button>
  );
}

export function App() {
  return (
    <TourProvider steps={steps} onComplete={() => console.log("done")}>
      <StartButton />
    </TourProvider>
  );
}
```

Define `steps` outside the component or wrap them in `useMemo`.

## Next.js (App Router)

The package ships with `"use client"`, so you can render `TourProvider` from a server layout. Put steps that contain functions (`beforeShow`, `render`) in a client component:

```tsx
"use client";
import { TourProvider, localStorageAdapter } from "simple-tour-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

export function OnboardingTour({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const storage = useMemo(() => localStorageAdapter(), []);
  const steps = useMemo(
    () => [
      { id: "dashboard", target: "#balance", title: "Balance" },
      {
        id: "payments",
        target: "#payments-table",
        title: "Payments",
        waitFor: 3000,
        beforeShow: () => router.push("/payments"),
      },
    ],
    [router],
  );
  return (
    <TourProvider id="onboarding-v1" steps={steps} storage={storage} autoStart>
      {children}
    </TourProvider>
  );
}
```

Import `simple-tour-react/styles.css` once in your root layout.

## `<TourProvider>` props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `steps` | `ReactTourStep[]` | required | The tour steps |
| `id` | `string` | none | Key used with `storage` to remember completion |
| `storage` | `TourStorage` | none | `localStorageAdapter()`, `memoryStorageAdapter()` or your own |
| `autoStart` | `boolean` | `false` | Start on mount (skipped if `storage` says it was seen) |
| `overlay` | `boolean \| OverlayOptions` | `true` | `{ opacity, padding, radius, closeOnClick, allowInteraction }` |
| `keyboard` | `boolean` | `true` | Arrow-key navigation |
| `closeOnEscape` | `boolean` | `true` | Close with Escape |
| `showProgress` | `boolean` | `true` | Show "2 of 5" |
| `showClose` | `boolean` | `true` | Show the close button |
| `arrow` | `boolean` | `true` | Show the tooltip arrow |
| `offset` | `number` | `12` | Gap between highlight and tooltip |
| `waitFor` | `number` | `0` | Default ms to wait for a target |
| `onTargetMissing` | `"center" \| "skip" \| "stop"` | `"center"` | What to do when a target is not found |
| `labels` | `Partial<TourLabels>` | English | Button text and progress formatter (i18n) |
| `zIndex` | `number` | `10000` | Base z-index |
| `className` | `string` | none | Extra class on every tooltip |
| `root` | `() => HTMLElement` | `document.body` | Where the overlay and tooltip mount |
| `stepComponent` | `ComponentType<StepRenderProps>` | `DefaultStep` | Replace the card for every step |
| `onStart`, `onStepChange`, `onComplete`, `onCancel`, `onError` | callbacks | none | Lifecycle hooks |

## Step options

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique id, used by `goTo("id")` |
| `target` | `string \| Element \| () => Element \| null` | Element to highlight. Omit for a centered modal |
| `title`, `content` | `string`, `ReactNode` | Default card content |
| `placement` | Floating UI placement | `"bottom"` by default |
| `padding`, `radius` | `number` | Cutout spacing and corner radius |
| `allowInteraction` | `boolean` | Let users click the highlighted element |
| `waitFor` | `number` | Ms to wait for the target to appear |
| `scroll` | `boolean \| ScrollIntoViewOptions` | Scroll behaviour |
| `buttons` | `StepButton[]` | Custom buttons, e.g. `{ label: "Skip", action: "cancel", variant: "ghost" }` |
| `render` | `(props) => ReactNode` | Fully custom content for this step |
| `beforeShow` | `(ctx) => void \| Promise<void>` | Runs before showing, e.g. route changes |
| `afterShow`, `beforeHide` | `(ctx) => void` | Lifecycle hooks |
| `onTargetMissing` | `"center" \| "skip" \| "stop"` | Per-step override |

## Hooks

```tsx
const { start, next, back, goTo, complete, cancel, isActive, index, total, step, status } = useTour();

useTourEvent("complete", () => api.markTourSeen());
```

`start({ at: "payments", force: true })` starts at a specific step and ignores storage.

## Custom rendering

```tsx
{
  id: "custom",
  target: "#theme-toggle",
  render: ({ ids, next, back, index, total }) => (
    <div>
      <h2 id={ids.title}>Make it yours</h2>
      <p id={ids.content}>Step {index + 1} of {total}</p>
      <button onClick={back}>Back</button>
      <button onClick={next} data-autofocus>Continue</button>
    </div>
  ),
}
```

Use `ids.title` and `ids.content` so screen readers announce the dialog correctly. Add `data-autofocus` to the element that should receive focus.

## Theming

Override CSS variables globally or under any selector:

```css
:root {
  --st-accent: #0ea5e9;
  --st-radius: 16px;
  --st-width: 360px;
  --st-overlay-color: 0, 0, 0;
}
```

Available variables: `--st-font`, `--st-bg`, `--st-fg`, `--st-muted`, `--st-border`, `--st-accent`, `--st-accent-fg`, `--st-overlay-color`, `--st-radius`, `--st-button-radius`, `--st-shadow`, `--st-width`, `--st-padding`, `--st-duration`.

## License

MIT © Isheanesu Madamombe
