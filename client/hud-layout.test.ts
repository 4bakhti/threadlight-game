import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Layout is not drawn in the unit tests, so these check the stylesheet's phone rules.
const css = readFileSync(new URL("./style.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** The text inside the block that starts with `header`, found by counting braces. */
function block(header: string): string {
  const start = css.indexOf(header);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index++) {
    if (css[index] === "{") depth++;
    if (css[index] === "}" && --depth === 0) return css.slice(open + 1, index);
  }
  return "";
}

/** The declarations of every rule whose selector list contains `selector`. */
function declarationsOf(body: string, selector: string): string {
  const found: string[] = [];
  for (const [, selectors = "", declarations = ""] of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors.split(",").some((part) => part.trim() === selector)) found.push(declarations);
  }
  return found.join("\n");
}

test("keeps the top bar values on one line on phones", () => {
  const phone = block("@media (max-width: 900px) {");
  expect(phone).not.toBe("");
  const labels = declarationsOf(phone, ".hud p") + declarationsOf(phone, ".hud strong");
  expect(labels).toContain("white-space: nowrap");
  expect(declarationsOf(phone, ".hud label")).toContain("white-space: nowrap");

  const upright = block("@media (max-width: 900px) and (max-aspect-ratio: 1 / 1) {");
  expect(upright).not.toBe("");
  expect(declarationsOf(upright, ".dawn")).toContain("grid-column: 1 / -1");
});
