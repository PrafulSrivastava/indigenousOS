// Renders results-one-pager.html to docs/images/results-one-pager.png (1600x900 at 2x).
// Uses the Playwright dev dependency and the installed Google Chrome.
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`file://${path.join(here, "results-one-pager.html")}`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(here, "..", "images", "results-one-pager.png") });
await browser.close();
console.log("wrote docs/images/results-one-pager.png");
