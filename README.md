# simple-tour

Accessible, customizable product tours for the web. MIT licensed.

| Package | Description |
| --- | --- |
| [`simple-tour-react`](./packages/react) | React and Next.js bindings |
| [`simple-tour-core`](./packages/core) | Framework-agnostic engine |

## Development

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
pnpm lint
pnpm typecheck
pnpm check:exports
```

`pnpm dev` starts the playground at http://localhost:5173 and uses the package source directly, so changes hot-reload.

## Releasing

```bash
pnpm changeset
git commit -am "feat: describe the change"
git push
```

The Release workflow opens a "Version Packages" PR. Merging it publishes both packages to npm. Add an `NPM_TOKEN` secret to the GitHub repository first.

See [docs/BUILD_GUIDE.md](./docs/BUILD_GUIDE.md) for a walkthrough of how the library is built.

## License

[MIT](./LICENSE)
