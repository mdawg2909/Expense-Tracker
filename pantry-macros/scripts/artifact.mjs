// npm run build:artifact — the copy published as a Claude artifact
import { readFileSync, writeFileSync } from "node:fs";
const file = new URL("../dist-artifact/index.html", import.meta.url);
let html = readFileSync(file, "utf8")
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, "")
  .replace(
    "</title>",
    `</title>
    <meta name="claude:search" content="A mobile kitchen app that reads a grocery receipt photo or a typed list into a pantry, then suggests recipes sized to hit daily or per-meal macro targets such as high protein or a cut. Styled like a nutrition-facts panel with a bold macro readout, bottom tab bar and bottom sheets. A meal planner and macro calculator." />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Sans:wght@400;500&family=Schibsted+Grotesk:wght@700&display=swap" />`,
  );
writeFileSync(file, html);
