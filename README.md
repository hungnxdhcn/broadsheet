# Broadsheet

Broadsheet is a React component library with editorial typography, square corners, and design tokens. Its interactive components use Base UI.

## Install from npm

After publication, install `@broadsheet/react` in your React app.

```sh
pnpm add @broadsheet/react
```

Import the stylesheet once in `src/main.tsx`. You do not need Tailwind for the npm package.

```tsx
import "@broadsheet/react/styles.css";
import { Button } from "@broadsheet/react";
```

## Install from the shadcn registry

Use a Tailwind v4 app with a `components.json` file. If you have not set up shadcn, run `pnpm dlx shadcn@latest init` in the app.

To serve the registry locally, run these commands in the Broadsheet checkout:

```sh
pnpm install --frozen-lockfile
REGISTRY_BASE_URL=http://127.0.0.1:4173/r pnpm build
pnpm --filter @broadsheet/docs preview --host 127.0.0.1
```

In your app, install the components:

```sh
pnpm dlx shadcn@latest add http://127.0.0.1:4173/r/button.json http://127.0.0.1:4173/r/dialog.json
```

The command copies the components and the shared `utils.ts` file into your app. It adds Broadsheet tokens and utilities to the stylesheet named in the `tailwind.css` field in `components.json`.

## Override the theme

For npm, put your `--bs-*` overrides in `src/theme.css`. Import that file after `@broadsheet/react/styles.css`. For shadcn, append the overrides after the merged theme in the stylesheet.

```css
:root {
	--bs-action-primary: oklch(0.45 0.16 250);
}

[data-theme="dark"] {
	--bs-action-primary: oklch(0.72 0.13 250);
}
```

Set `data-theme="dark"` on a wrapper such as `<section data-theme="dark">` to apply the dark tokens to that subtree. Set it on `<html>` to include dialogs that render outside the wrapper.

## Run the checks

Use Node 24 and the pnpm version in `package.json`. Run these commands in the Broadsheet checkout:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm test
pnpm lint:bans
pnpm lint:packages
pnpm smoke:consumer
pnpm exec playwright install chromium --with-deps
PW_CHANNEL="" pnpm test:e2e
pnpm exec changeset status
```

`pnpm smoke:consumer` installs both distributions into fresh apps. It type-checks each app and verifies the Broadsheet tokens and a consumer override in each production stylesheet.
