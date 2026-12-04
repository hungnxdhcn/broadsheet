---
"@broadsheet/react": minor
---

Add `Select`, an accessible single-choice listbox built on Base UI, and a `Footer` registry block.

- `Select` is exported from `@broadsheet/react` and `@broadsheet/react/select`. It is non-modal by default, so it does not lock page scroll. Items are labelled through `items`, so the trigger shows the chosen label.
- `Footer` is a shadcn registry block (`footer`), not an npm export. Copy it into your app with `npx shadcn@latest add <registry>/footer.json`, then edit its content directly. It depends only on the theme and `utils`.
