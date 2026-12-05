import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

// The tips "Did you know?": every registered tip has an English and a German text, a sane length, and its key is a
// feature the module counts (registerUsage), so the tips and the usage data speak of the same things.
const ENTRY = "sla.mjs";
const source = readFileSync(new URL(`../scripts/${ENTRY}`, import.meta.url), "utf8");
const lang = name => JSON.parse(readFileSync(new URL(`../lang/${name}.json`, import.meta.url), "utf8"));
const lookup = (data, path) => path.split(".").reduce((node, part) => node?.[part], data);

const block = source.match(/registerTips\(MODULE_ID, \[([\s\S]*?)\n\s*\]\);/)?.[1] ?? "";
const tips = [...block.matchAll(/key: "(\w+)", text: "([\w.]+)"/g)].map(match => ({key: match[1], text: match[2]}));
const features = (source.match(/features: \[([^\]]*)\]/)?.[1] ?? "").match(/"(\w+)"/g)?.map(item => item.slice(1, -1)) ?? [];

test("3 to 6 tips are registered", () => {
  assert.ok(tips.length >= 3 && tips.length <= 6, `found ${tips.length}`);
  assert.equal(new Set(tips.map(tip => tip.key)).size, tips.length);
});

test("every tip has an English and a German text within the limits", () => {
  for ( const name of ["en", "de"] ) {
    const data = lang(name);
    for ( const tip of tips ) {
      const text = lookup(data, tip.text);
      assert.equal(typeof text, "string", `${name}: ${tip.text}`);
      assert.ok(text.length <= 140, `${name}: ${tip.text} has ${text.length} characters`);
      assert.ok(!/[;]| [-–—] /.test(text), `${name}: ${tip.text} has a semicolon or a dash as punctuation`);
    }
  }
});

// Tips about tooltips and settings have no usage counter: the tip is done when the chip is hovered (the selector map next
// to the registration calls tipUsed) or when the setting differs from its default (used).
test("every tip key is a counted feature or has its own sign of use", () => {
  const chunks = block.split(/\n\s*(?=\{key:)/);
  for ( const tip of tips ) {
    const chunk = chunks.find(part => part.includes(`key: "${tip.key}"`)) ?? "";
    const signOfUse = chunk.includes("used:") || source.includes(`": "${tip.key}"`);
    assert.ok(features.includes(tip.key) || signOfUse, `${tip.key} has no sign of use`);
  }
});
