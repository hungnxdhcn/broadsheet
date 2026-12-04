---
"@broadsheet/react": minor
"@broadsheet/tokens": minor
---

Initial public release of Broadsheet, an editorial-style component library.

- `@broadsheet/tokens`: W3C DTCG design tokens (primitive and semantic layers, light and dark modes) compiled to `tokens.css`, `theme.css` (Tailwind v4 `@theme inline`), and `tw-merge-groups.json`. Ships a strict parser that rejects unknown token types, broken aliases, and alias cycles.
- `@broadsheet/react`: Button, Input (Field, FieldLabel, FieldDescription, FieldError), Dialog, Tabs, Tooltip, Plate, Heading, Kicker, Rule, Stamp. Built on Base UI with Tailwind v4 styling. Includes scroll-driven `reveal` motion that respects `prefers-reduced-motion`.
- Also available as a shadcn-style registry (`broadsheet-theme`, `utils`, and per-component items) for copy-in installs.

To use: install `@broadsheet/react` and `@broadsheet/tokens`, then import `@broadsheet/react/styles.css` once. Override brand colors by redefining `--bs-action-primary` (and other `--bs-*` tokens) in your own CSS after the import.
