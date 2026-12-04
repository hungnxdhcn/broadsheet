import { Footer } from "@/blocks/footer";
import { Halftone } from "@/blocks/halftone";
import {
  Backdrop,
  Button,
  Cursor,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Heading,
  Input,
  Kicker,
  Plate,
  Rule,
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Stamp,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@broadsheet/react";
import type { CursorVariant } from "@broadsheet/react";
import { useState } from "react";
import type { FormEvent } from "react";
import { applyTheme, readTheme } from "./theme";
import type { ThemeChoice } from "./theme";

const THEMES: readonly ThemeChoice[] = ["system", "light", "dark"];
const CURSORS = [["off", "Off"], ["ink", "Ink"], ["guides", "Guides"]] as const;

const SWATCHES: ReadonlyArray<{ readonly name: string; readonly cssVar: string }> = [
  { name: "surface", cssVar: "--bs-surface-default" },
  { name: "surface-raised", cssVar: "--bs-surface-raised" },
  { name: "surface-inverse", cssVar: "--bs-surface-inverse" },
  { name: "action", cssVar: "--bs-action-primary" },
  { name: "content-muted", cssVar: "--bs-content-muted" },
  { name: "content-danger", cssVar: "--bs-content-danger" },
];

function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);
  return (
    <div role="group" aria-label="Colour theme" className="doc-theme">
      {THEMES.map((t) => (
        <Button
          key={t}
          size="sm"
          variant={choice === t ? "primary" : "secondary"}
          aria-pressed={choice === t}
          onClick={() => {
            setChoice(t);
            applyTheme(t);
          }}
        >
          {t}
        </Button>
      ))}
    </div>
  );
}

function Section({ no, title, children }: { readonly no: string; readonly title: string; readonly children: React.ReactNode }) {
  return (
    <section className="doc-section reveal" aria-labelledby={`s-${no}`}>
      <Rule weight="rule" />
      <div className="doc-section-grid">
        <header>
          <Kicker>§ {no}</Kicker>
          <Heading id={`s-${no}`} size="h2" className="doc-section-title">
            {title}
          </Heading>
        </header>
        <div className="doc-specimen">{children}</div>
      </div>
    </section>
  );
}

const EDITIONS = [
  { label: "Morning", value: "morning" },
  { label: "Evening", value: "evening" },
  { label: "Weekend", value: "weekend" },
] as const;

function EditionSelect() {
  const [edition, setEdition] = useState<string | null>("morning");
  return (
    <Select items={EDITIONS} value={edition} onValueChange={setEdition} name="edition">
      <div className="doc-select">
        <SelectLabel>Edition</SelectLabel>
        <SelectTrigger>
          <SelectValue placeholder="Choose an edition" />
        </SelectTrigger>
      </div>
      <SelectContent>
        {EDITIONS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SignupForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const invalid = submitted && !/^\S+@\S+\.\S+$/.test(email);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="doc-form">
      <Field name="email" invalid={invalid}>
        <FieldLabel>Email address</FieldLabel>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <FieldDescription>We send one letter a month. Nothing else.</FieldDescription>
        {invalid ? <FieldError match>Enter an address like name@example.com.</FieldError> : null}
      </Field>
      <Button type="submit">Subscribe</Button>
    </form>
  );
}

export function App() {
  const [cursor, setCursor] = useState<CursorVariant | "off">("off");
  const [grid, setGrid] = useState(false);
  const [halftone, setHalftone] = useState(false);

  return (
    <TooltipProvider delay={200}>
      {cursor !== "off" && <Cursor variant={cursor} />}
      <Backdrop grid={grid} />
      <a href="#main" className="doc-skip">
        Skip to content
      </a>
      <div className="doc-page">
        <header className="doc-masthead">
          <Rule weight="double" />
          <div className="doc-masthead-row">
            <Kicker>Broadsheet — Vol. 0.1</Kicker>
            <nav aria-label="Sections" className="doc-nav">
              <a href="#components">Components</a>
              <a href="#tokens">Tokens</a>
              <a href="#install">Install</a>
            </nav>
            <ThemeSwitch />
          </div>
          <Rule weight="hairline" />
        </header>

        <main id="main">
          <section className="doc-hero" aria-labelledby="hero-title">
            {halftone && <Halftone className="doc-halftone" />}
            <div className="doc-hero-title">
              <Heading id="hero-title" level={1} size="display">
                Print, but you can press it.
              </Heading>
            </div>
            <div className="doc-hero-stamp">
              <Stamp>MIT · v0.1</Stamp>
            </div>
            <div className="doc-hero-copy">
              <p className="doc-lead">
                An editorial component library for the web: square corners, hard shadows, hairline rules and a
                typeface with opinions. Accessible primitives from Base UI underneath, tokens on top.
              </p>
              <div className="doc-actions">
                <Button size="lg" render={<a href="#install" />} nativeButton={false}>
                  Install
                </Button>
                <Button size="lg" variant="ghost" render={<a href="#components" />} nativeButton={false}>
                  See the specimens
                </Button>
              </div>
            </div>
          </section>

          <div id="components">
            <Section no="01" title="Buttons">
              <div className="doc-row">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button disabled focusableWhenDisabled><span>Disabled</span></Button>
              </div>
              <div className="doc-row">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
            </Section>

            <Section no="02" title="Fields">
              <SignupForm />
              <EditionSelect />
            </Section>

            <Section no="03" title="Tabs">
              <Tabs defaultValue="notes">
                <TabsList aria-label="Edition">
                  <TabsTab value="notes">Notes</TabsTab>
                  <TabsTab value="specs">Specs</TabsTab>
                  <TabsTab value="changes">Changes</TabsTab>
                </TabsList>
                <TabsPanel value="notes">Arrow keys move between tabs. Home and End jump to the ends.</TabsPanel>
                <TabsPanel value="specs">Selected state is announced by the tablist role, not by colour alone.</TabsPanel>
                <TabsPanel value="changes">0.1.0: first public release of the specimen set.</TabsPanel>
              </Tabs>
            </Section>

            <Section no="04" title="Dialog and tooltip">
              <div className="doc-row">
                <Dialog>
                  <DialogTrigger render={<Button variant="secondary" />}>Open dialog</DialogTrigger>
                  <DialogContent>
                    <DialogTitle>Publish this edition?</DialogTitle>
                    <DialogDescription>
                      Focus is trapped here. Escape closes it and returns focus to the button that opened it.
                    </DialogDescription>
                    <div className="doc-row doc-dialog-actions">
                      <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
                      <DialogClose render={<Button />}>Publish</DialogClose>
                    </div>
                  </DialogContent>
                </Dialog>
                <Tooltip>
                  <TooltipTrigger render={<Button variant="ghost" />}>Hover or focus me</TooltipTrigger>
                  <TooltipContent>Shown on hover and keyboard focus</TooltipContent>
                </Tooltip>
              </div>
            </Section>

            <Section no="05" title="Plates">
              <div className="doc-plates">
                <Plate>
                  <Kicker>Paper</Kicker>
                  <Heading size="h3">Raised, with a hard shadow.</Heading>
                </Plate>
                <Plate tone="inverse" lift="flat">
                  <Kicker className="doc-inverse-kicker">Inverse</Kicker>
                  <Heading size="h3" className="doc-inverse-heading">
                    Flat, for contrast.
                  </Heading>
                </Plate>
              </div>
            </Section>
          </div>

          <div id="tokens">
            <Section no="06" title="Tokens">
              <ul className="doc-swatches" aria-label="Semantic colour tokens">
                {SWATCHES.map((s) => (
                  <li key={s.name}>
                    <span className="doc-swatch" style={{ background: `var(${s.cssVar})` }} aria-hidden="true" />
                    <code>{s.name}</code>
                  </li>
                ))}
              </ul>
              <div className="doc-type">
                <p className="doc-type-display">Fraunces — display</p>
                <p>Public Sans — body and interface text.</p>
                <p className="doc-type-label">IBM Plex Mono — labels</p>
              </div>
            </Section>
          </div>

          <div id="install">
            <Section no="07" title="Install">
              <p className="doc-lead">Two ways, one source of truth.</p>
              <pre className="doc-code" tabIndex={0}>
                <code>{`# npm
pnpm add @broadsheet/react
import "@broadsheet/react/styles.css";

# or copy the source (shadcn registry)
npx shadcn@latest add https://YOUR-DOMAIN/r/button.json`}</code>
              </pre>
            </Section>
          </div>

          <Section no="08" title="Cursor and backdrop">
            <p className="doc-lead">
              Mount <code>Cursor</code> once near the page root. Ink replaces the pointer over page content.
              Guides shows page coordinates and keeps the system cursor.
            </p>
            <div className="doc-cursor-options" role="group" aria-label="Cursor">
              {CURSORS.map(([value, label]) => (
                <Button key={value} size="sm" variant={cursor === value ? "primary" : "secondary"}
                  aria-pressed={cursor === value} onClick={() => setCursor(value)}>
                  {label}
                </Button>
              ))}
            </div>
            <p className="doc-lead">
              Mount <code>Backdrop</code> to add paper grain. Set <code>grid</code> to add a print grid and crop marks.
            </p>
            <p className="doc-lead">
              Install <code>Halftone</code> from the registry. Put it in a positioned hero, away from paragraphs.
            </p>
            <div className="doc-row">
              <Button size="sm" variant={grid ? "primary" : "secondary"} aria-pressed={grid} onClick={() => setGrid(!grid)}>
                Grid
              </Button>
              <Button size="sm" variant={halftone ? "primary" : "secondary"} aria-pressed={halftone}
                onClick={() => setHalftone(!halftone)}>
                Halftone
              </Button>
            </div>
          </Section>
        </main>

        <div className="doc-footer">
          <Footer
            brand="Broadsheet"
            tagline="An editorial component library for the web. Vol. 0.1."
            columns={[
              {
                title: "Contents",
                links: [
                  { label: "Components", href: "#components" },
                  { label: "Tokens", href: "#tokens" },
                  { label: "Install", href: "#install" },
                ],
              },
            ]}
            legal="Set in Fraunces, Public Sans and IBM Plex Mono. MIT licensed."
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
