import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/public-sans/index.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@broadsheet/react/styles.css";
import "./docs.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { readEffects } from "./effects";

const container = document.getElementById("root");
if (container === null) throw new Error("Missing #root element in index.html");

createRoot(container).render(
  <StrictMode>
    <App initialEffects={readEffects()} effectsExpanded={!window.matchMedia("(max-width: 52rem)").matches} />
  </StrictMode>,
);
