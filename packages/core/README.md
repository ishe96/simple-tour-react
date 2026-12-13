# simple-tour-core

The framework-agnostic engine behind [`simple-tour-react`](https://www.npmjs.com/package/simple-tour-react). Use it directly with vanilla JS, or to build bindings for Vue, Svelte or Angular. MIT licensed.

## Install

```bash
npm i simple-tour-core
```

## Usage

```ts
import { createTour, localStorageAdapter } from "simple-tour-core";
import "simple-tour-core/styles.css";

const tour = createTour({
  id: "dashboard-v1",
  storage: localStorageAdapter(),
  steps: [
    { id: "welcome", title: "Welcome", content: "Let's take a quick look around." },
    { id: "balance", target: "#balance", title: "Balance", placement: "right" },
    { id: "send", target: "#send", title: "Send money", allowInteraction: true },
  ],
  onComplete: () => console.log("completed"),
});

document.querySelector("#help")?.addEventListener("click", () => tour.start({ force: true }));
```

## API

- `createTour(options)` returns a `Tour`
- `tour.start({ at?, force? })`, `next()`, `back()`, `goTo(idOrIndex)`, `complete()`, `cancel()`, `destroy()`
- `tour.getState()` and `tour.subscribe(listener)`, compatible with `useSyncExternalStore`
- `tour.on(event, handler)` for `start`, `show`, `hide`, `complete`, `cancel`, `error`
- `tour.setOptions(partial)` to update options at runtime

Set `renderContent: "external"` to keep the overlay, positioning, focus and keyboard handling while rendering the step content yourself into `tour.getState().container`.

See the [`simple-tour-react` README](https://www.npmjs.com/package/simple-tour-react) for the full list of options.

## License

MIT © Isheanesu Madamombe
