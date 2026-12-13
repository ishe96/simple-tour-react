# simple-tour-react: Step-by-Step Build Guide

How the library is built, why each piece exists, and how to ship it to npm.

## What you are building

Two npm packages in one pnpm monorepo:

| Package | Role | Depends on |
| --- | --- | --- |
| `simple-tour-core` | Framework-agnostic engine: state machine, overlay, positioning, focus and keyboard handling, storage | `@floating-ui/dom` |
| `simple-tour-react` | React bindings: `TourProvider`, `useTour`, `useTourEvent`, portal rendering | `simple-tour-core`, peer `react` |

Keeping the engine free of React means the same core can power Vue, Svelte or plain-JS bindings later, and it keeps the React layer small (about 4 KB before minification).

Final layout:

```
simple-tour/
├─ packages/
│  ├─ core/
│  │  ├─ src/        engine source and styles.css
│  │  └─ test/       tour.test.ts, ssr.node.test.ts
│  └─ react/
│     ├─ src/        TourProvider, DefaultStep, hooks, context, types
│     └─ test/       TourProvider.test.tsx
├─ apps/playground/  Vite + React demo using the source directly
├─ docs/BUILD_GUIDE.md
├─ .changeset/       versioning config
├─ .github/workflows CI and release
├─ biome.json, tsconfig.base.json, vitest.config.ts, pnpm-workspace.yaml
└─ LICENSE (MIT)
```

## Step 1: Prepare your machine

1. Install Node.js 18 or later (22 LTS recommended).
2. Enable pnpm: `corepack enable` then `corepack prepare pnpm@latest --activate`.
3. Create an npm account at npmjs.com and enable two-factor authentication.
4. Create an empty GitHub repository named `simple-tour`.

## Step 2: Create the monorepo root

```bash
mkdir simple-tour && cd simple-tour
git init
pnpm init
```

Edit the root `package.json` so it is private (the root is never published), uses ESM, and holds every shared dev tool:

```json
{
  "name": "simple-tour",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.28.0",
  "scripts": {
    "build": "pnpm -r --filter \"./packages/**\" build",
    "dev": "pnpm --filter playground dev",
    "test": "vitest run",
    "typecheck": "pnpm -r typecheck",
    "lint": "biome check .",
    "check:exports": "pnpm -r --filter \"./packages/**\" check:exports",
    "changeset": "changeset",
    "version-packages": "changeset version",
    "release": "pnpm build && changeset publish"
  }
}
```

Tell pnpm which folders are workspace packages in `pnpm-workspace.yaml`:

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

Install the shared tooling once at the root:

```bash
pnpm add -w -D typescript tsup vitest jsdom @biomejs/biome @changesets/cli \
  react react-dom @types/react @types/react-dom @testing-library/react \
  publint @arethetypeswrong/cli @types/node
```

Then add these config files (all included in the repo):

- `tsconfig.base.json`: strict TypeScript, `moduleResolution: "Bundler"`, `jsx: "react-jsx"`, `noUncheckedIndexedAccess`. Each package extends it.
- `biome.json`: linting and formatting in one fast tool.
- `LICENSE`: the MIT text with your name and year.
- `.gitignore`: `node_modules`, `dist`, `coverage`.

## Step 3: Scaffold the core package

```bash
mkdir -p packages/core/src packages/core/test
```

The `package.json` is what makes the library work everywhere. The important fields:

```json
{
  "name": "simple-tour-core",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
      "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
    },
    "./styles.css": "./dist/styles.css"
  },
  "sideEffects": ["*.css"],
  "files": ["dist"],
  "engines": { "node": ">=18" },
  "dependencies": { "@floating-ui/dom": "^1.6.12" }
}
```

What each field does:

- **`exports`** is the modern entry map. `import` serves ESM to bundlers and Node; `require` serves CommonJS. Each has its own `types` so TypeScript resolves correctly in both modes.
- **`main`, `module`, `types`** are fallbacks for older tools.
- **`sideEffects: ["*.css"]`** lets bundlers tree-shake unused JavaScript while keeping CSS imports.
- **`files: ["dist"]`** publishes only the build output.

`tsup.config.ts` builds ESM, CJS and type declarations in one command, then copies the stylesheet:

```ts
import { copyFileSync } from "node:fs";
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  target: "es2020",
  onSuccess: async () => {
    copyFileSync("src/styles.css", "dist/styles.css");
  },
});
```

`@floating-ui/dom` is a regular dependency, so tsup leaves it external and npm installs it alongside your package.

## Step 4: Define the public types first

Write `src/types.ts` before any logic. It is the contract users code against, and getting it right early prevents breaking changes later. The key types:

- **`TourStep<C>`**: `id`, `target`, `title`, `content`, `placement`, `padding`, `radius`, `allowInteraction`, `waitFor`, `scroll`, `buttons`, `onTargetMissing`, and the hooks `beforeShow`, `afterShow`, `beforeHide`. `C` is the content type: `string | Node` in core, `ReactNode` in React.
- **`TargetResolver`**: `string | Element | (() => Element | null)`. Selectors cover most cases, functions cover refs and dynamic lookups.
- **`TourOptions<C>`**: global settings plus the callbacks `onStart`, `onStepChange`, `onComplete`, `onCancel`, `onError`.
- **`TourState<C>`**: an immutable snapshot with `status`, `index`, `total`, `step`, `target`, `container` and `ids`.
- **`TourStorage`**: `get(key)` and `set(key, value)`, either of which may be async, so the app can persist "seen" status to a backend.

## Step 5: The event emitter and the store

`src/emitter.ts` is a typed, roughly 30-line event emitter. Events are `start`, `show`, `hide`, `complete`, `cancel` and `error`.

The tour also works as a tiny store with two methods:

```ts
getState = (): TourState<C> => this.state;

subscribe = (listener: () => void) => {
  this.listeners.add(listener);
  return () => this.listeners.delete(listener);
};
```

Every change replaces `this.state` with a new object and notifies listeners. That is exactly the contract React's `useSyncExternalStore` expects, so the React layer needs no extra state management. Methods are arrow-function properties, so they keep `this` when passed around (`onClick={tour.next}`).

## Step 6: DOM utilities and SSR safety

`src/dom.ts` holds the browser-only helpers:

- **`isBrowser()`**: `start()` returns `false` on the server. Nothing touches `window` or `document` at import time or in the constructor. This is what makes the package safe for Next.js server rendering.
- **`resolveTarget()`**: turns a selector, element or function into an element.
- **`waitForElement(target, timeout)`**: resolves immediately if the element exists. Otherwise it watches the DOM with a `MutationObserver` until the element appears or the timeout passes. This handles lazy-loaded components and route changes.
- **`scrollToTarget()`**: skips elements already in view, honours `prefers-reduced-motion`, and waits until the element stops moving (three stable animation frames, or one second) before the tooltip is positioned.
- **`trapFocus()`** and **`isEditable()`**: keep Tab inside the dialog, and stop arrow-key navigation while the user is typing in an input.

## Step 7: The highlight overlay

`src/overlay.ts` draws one full-screen SVG `<path>` with `fill-rule="evenodd"`: an outer rectangle covering the viewport plus an inner rounded rectangle around the target. The even-odd rule turns the inner shape into a hole.

Why a path instead of an SVG mask or a huge `box-shadow`:

- **Click-through works.** Browsers hit-test the hole in an even-odd path as empty, so clicks can reach the highlighted element. With a mask, the masked area still catches clicks.
- **Rounded corners and padding** are just numbers in the path.
- **One element** to fade in and out.

When a step has `allowInteraction: false`, a transparent `.st-blocker` div sits exactly over the hole to absorb clicks. The overlay listens for window resize and is refreshed on every reposition, so the hole follows the target while scrolling.

## Step 8: Positioning with Floating UI

`src/position.ts` wraps `@floating-ui/dom`:

```ts
autoUpdate(reference, floating, () => {
  computePosition(reference, floating, {
    strategy: "fixed",
    placement,
    middleware: [offset(gap), flip({ padding: 8 }), shift({ padding: 8 }), arrow({ element })],
  }).then(({ x, y, placement, middlewareData }) => { ... });
});
```

- **`flip`** moves the tooltip to the opposite side when it would overflow the viewport.
- **`shift`** slides it along the edge to keep it on screen.
- **`arrow`** calculates where the pointer should sit.
- **`autoUpdate`** re-runs on scroll, resize and element size changes. This is also when the overlay refreshes.
- **`strategy: "fixed"`** avoids most problems with scrolling parents.

The offset adds the cutout padding, so the gap is measured from the highlight rather than from the raw element. Steps without a target use `centerTooltip()`, which shows a centered modal.

## Step 9: Default rendering and accessibility

`src/render.ts` builds a tooltip shell once per tour:

```html
<div class="st-tooltip" role="dialog" aria-modal="true"
     aria-labelledby="st-1-title" aria-describedby="st-1-content" tabindex="-1">
  <div class="st-arrow"></div>
  <div class="st-body"> ...step content... </div>
</div>
```

In `default` mode the core fills `.st-body` with a header, content, progress and buttons. String content is set with `textContent`, never `innerHTML`, so step text cannot inject markup.

The accessibility checklist built into the engine:

- **Dialog semantics:** `role="dialog"`, labelled and described by stable ids.
- **Focus:** moves to `[data-autofocus]`, the primary button, or the dialog itself. Focus stays inside while the tour is open and returns to the previously focused element when it ends.
- **Keyboard:** Escape closes, the left and right arrow keys move between steps, and Tab cycles within the dialog.
- **Reduced motion:** transitions and smooth scrolling are disabled.

## Step 10: The Tour state machine

`src/tour.ts` ties everything together. The life of one step:

1. `start()` checks storage (unless `force` is set), mounts the overlay and tooltip shell, sets `status: "running"`, then emits `start`.
2. `show(index)` takes a new **token**. Every async gap re-checks it, so a fast double-click or an unmount can never show a stale step.
3. The previous step's `beforeHide` runs, then the new step's `beforeShow` is awaited. This is where route changes happen.
4. The target is resolved with `waitFor`. If it is missing, the step either shows centered (`center`), moves on in the same direction (`skip`), or ends the tour (`stop`). An `error` event is emitted in all three cases.
5. The target is scrolled into view.
6. The overlay is updated, content is rendered (or left to an external renderer), state is published, and positioning is attached.
7. On the next animation frame the tooltip fades in and receives focus. Then `show`, `onStepChange` and `afterShow` fire.
8. `complete()` or `cancel()` tears everything down, restores focus, saves the result to storage, and fires the matching callbacks.

`destroy()` tears down without firing callbacks and leaves the instance reusable. React StrictMode depends on this, because it mounts, unmounts and remounts effects in development.

## Step 11: Theming with CSS variables

`src/styles.css` exposes every visual decision as a custom property: `--st-bg`, `--st-fg`, `--st-accent`, `--st-radius`, `--st-width`, `--st-overlay-color` and others. Users theme the tour without rebuilding, and dark mode is just a scoped override:

```css
[data-theme="dark"] {
  --st-bg: #1f2937;
  --st-fg: #f9fafb;
  --st-accent: #22c55e;
}
```

Every class is prefixed `st-` to avoid clashing with app styles.

Build and check the core:

```bash
cd packages/core
pnpm build
pnpm typecheck
```

## Step 12: The React package

```bash
mkdir -p packages/react/src packages/react/test
```

Key `package.json` differences from the core:

```json
{
  "name": "simple-tour-react",
  "dependencies": { "simple-tour-core": "workspace:^" },
  "peerDependencies": { "react": ">=18", "react-dom": ">=18" }
}
```

- **`workspace:^`** links the local core during development. pnpm replaces it with the real version number when publishing.
- **React is a peer dependency,** so the app's React is used. Listing it under `dependencies` would install a second copy and break hooks.

The tsup config adds the Next.js directive and keeps React external:

```ts
export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  external: ["react", "react-dom", "simple-tour-core"],
  banner: { js: '"use client";' },
});
```

Gotcha: tsup's `treeshake: true` option runs Rollup, which strips the `"use client"` banner. Leave it off for the React package; esbuild still removes dead code.

How `TourProvider` works:

1. It creates the tour once with `useState(() => createTour({ ..., renderContent: "external" }))`. External mode tells the core to handle the overlay, positioning, focus and keys but leave `.st-body` empty.
2. An effect calls `tour.setOptions()` after each render, so callbacks and labels are always current.
3. A second effect handles `autoStart` and calls `tour.destroy()` on unmount.
4. `useSyncExternalStore(tour.subscribe, tour.getState, tour.getState)` re-renders whenever the tour changes. The third argument is the server snapshot, which keeps SSR safe.
5. While running, it renders the current step into the core's container with `createPortal`. The content is `step.render(props)` if provided, otherwise the `stepComponent` (default `DefaultStep`). The portal is keyed by step id, so each step mounts fresh.

`useTour()` returns the state plus `start`, `next`, `back`, `goTo`, `complete` and `cancel`. `useTourEvent(event, handler)` subscribes to engine events and always calls the latest handler.

The React package copies `styles.css` from the core during the build, so users import `simple-tour-react/styles.css`.

## Step 13: Tests

`vitest.config.ts` at the root runs every package's tests in jsdom, except files named `*.node.test.ts`, which run in plain Node:

```ts
test: {
  environment: "jsdom",
  environmentMatchGlobs: [["**/*.node.test.ts", "node"]],
  include: ["packages/*/test/**/*.test.{ts,tsx}"],
}
```

The suite (13 tests) covers:

- **Core:** dialog semantics, next/back/goTo/complete, Escape and arrow keys, skip and center for missing targets, `waitFor` with late elements, storage with `force`, external render mode, and async `beforeShow` ordering.
- **SSR:** importing and constructing a tour in Node without a DOM. `start()` safely returns `false`.
- **React:** a full tour through the portal under StrictMode, a custom per-step `render`, and `renderToString` on the server.

```bash
pnpm test
```

## Step 14: The playground

`apps/playground` is a Vite + React app that imports the packages by name. `vite.config.ts` aliases those names to the source files, so edits hot-reload without rebuilding:

```ts
resolve: {
  alias: {
    "simple-tour-react/styles.css": src("../../packages/core/src/styles.css"),
    "simple-tour-react": src("../../packages/react/src/index.ts"),
    "simple-tour-core": src("../../packages/core/src/index.ts"),
  },
}
```

```bash
pnpm dev
```

The demo dashboard exercises every feature: a centered welcome step, placement, clickable highlights, a custom-rendered step, a skipped missing target, scrolling to a target below the fold, light and dark themes, storage, and an event log.

## Step 15: Check the package like a consumer would

Before publishing, check that the package resolves correctly for every kind of consumer:

```bash
pnpm build
pnpm check:exports
```

That runs two tools per package:

- **publint** lints `package.json` against how bundlers and Node actually resolve packages.
- **@arethetypeswrong/cli** confirms TypeScript finds the right declarations for both `import` and `require`.

Both should report "No problems found". To see exactly what will be uploaded, run `npm pack --dry-run` inside a package folder.

To try the package in another project (for example a Next.js app) before publishing:

```bash
cd packages/core && pnpm pack
cd ../react && pnpm pack
cd ~/my-next-app
npm i ../simple-tour/packages/core/simple-tour-core-0.1.0.tgz \
      ../simple-tour/packages/react/simple-tour-react-0.1.0.tgz
```

## Step 16: CI and releases

`.github/workflows/ci.yml` runs lint, build, typecheck, tests and the export checks on every push and pull request.

Releases use **Changesets**:

1. After a change, run `pnpm changeset`, pick the packages, choose patch, minor or major, and write a one-line summary.
2. Commit the generated file in `.changeset/` along with your code.
3. When you are ready to release, start the **Release** workflow by hand from the Actions tab (Run workflow on `master`). With pending changesets it opens a "Version Packages" pull request that bumps versions and writes changelogs.
4. Merge that pull request, then run the **Release** workflow again. With no pending changesets it publishes any unpublished versions of both packages to npm with provenance.

The workflow never runs on push, so merging to `master` never publishes on its own.

The config marks the two packages as `fixed`, so they always share a version number.

One-time setup:

1. In npmjs.com, create an **Automation** access token.
2. In GitHub, go to Settings → Secrets and variables → Actions and add it as `NPM_TOKEN`.
3. In Settings → Actions → General, allow GitHub Actions to create pull requests.
4. Replace `<your-github-username>` in both packages' `repository.url` with your GitHub username. Provenance requires it to match the repository.

For the very first publish you can also release by hand:

```bash
npm login
pnpm build
pnpm -r --filter "./packages/**" publish --access public
```

## Step 17: Use it in a Next.js app

```bash
npm i simple-tour-react
```

```tsx
import "simple-tour-react/styles.css";
```

Import the stylesheet once in `app/layout.tsx`. Then create a client component that wraps your app in `TourProvider` and uses `useRouter().push()` in `beforeShow` for tours that span several pages. The package README has a complete example.

## Troubleshooting

- **The tooltip or overlay appears behind something.** An ancestor with `transform`, `filter` or `z-index` creates a new stacking context. Mount into `document.body` (the default) or raise `zIndex`.
- **A step shows centered instead of next to the element.** The target was not found in time. Increase `waitFor`, or check the selector.
- **Steps re-render constantly.** Define `steps` outside the component or wrap them in `useMemo`.
- **"Hooks must be used inside TourProvider".** `useTour` was called in a component that is not wrapped by `TourProvider`.
- **Next.js error about client components.** Make sure you import from `simple-tour-react`, not from a deep path, so the `"use client"` directive applies.

## Roadmap ideas

- **size-limit** in CI to protect the bundle budget.
- **Playwright end-to-end tests** for real-browser positioning (the playground already makes a good test page).
- **Beacons and hotspots:** pulsing dots that open a single step.
- **Multiple named tours** and a `TourManager` that queues them.
- **Analytics hooks:** time per step and drop-off step.
- **Vue and Svelte bindings** on the same core.
- **A docs site** with live examples, for example built with Next.js or Astro and deployed to Vercel.
