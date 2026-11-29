import { expect, test, type Page } from "@playwright/test";

/** Fails the test on any uncaught page error or console error. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // The dev server's optional voice and SMS relays are not configured in tests.
    if (/\/api\/(gradium|vonage)|Failed to load resource/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

async function loadExample(page: Page, summary: RegExp, chip: RegExp) {
  await page.locator("details.demo-details summary", { hasText: summary }).click();
  await page.locator(".demo-chips-bar .demo-chip", { hasText: chip }).click();
}

test.describe("Home", () => {
  test("shows one card per task and opens each task @phone", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "What do you need to do?" })).toBeVisible();

    const cards = page.locator(".home-cards .home-card");
    await expect(cards).toHaveCount(8);
    await expect(page.locator(".home-staff .home-staff-link")).toHaveCount(2);

    const tasks: [string, RegExp][] = [
      ["report", /Report an illness or injury/],
      ["translate", /Translate/],
      ["alert", /Show an alert to the village/],
      ["notice", /Pass on an official notice/],
      ["words", /Find Nicobarese words/],
      ["learn", /Learn/],
      ["practice", /Save a remedy, recipe or practice/],
      ["market", /Sell island goods/],
      ["overview", /Island overview/],
      ["model-check", /./],
    ];
    for (const [id, heading] of tasks) {
      await page.goto("/");
      await page.locator(`[data-task="${id}"]`).click();
      await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(heading);
      await expect(page.getByRole("link", { name: "All tasks", exact: true })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("marks the last task used and the switcher changes task", async ({ page }) => {
    await page.goto("/words");
    await page.getByRole("link", { name: "All tasks", exact: true }).click();
    await expect(page.locator('[data-task="words"] .home-card-last')).toHaveText("Last used");

    await page.goto("/report");
    await page.getByLabel("Switch task").selectOption("/alert");
    await expect(page).toHaveURL(/\/alert$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Show an alert to the village");
  });

  test("old addresses still work", async ({ page }) => {
    for (const [from, to] of [
      ["/translator", "/translate"],
      ["/intake", "/report"],
      ["/announcer", "/alert"],
      ["/archive", "/practice"],
      ["/dashboard", "/overview"],
      ["/eval", "/model-check"],
      ["/no-such-page", "/"],
    ]) {
      await page.goto(from);
      await expect(page).toHaveURL(new RegExp(`${to}$`));
    }
  });
});

test.describe("Report an illness or injury", () => {
  test("a child with a danger sign is critical, with referral first @phone", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/report");
    await loadExample(page, /example report/, /not drinking/);
    await page.getByRole("button", { name: "Check this report" }).click();

    const result = page.locator(".result-card");
    await expect(result).toBeVisible();
    await expect(result).toContainText(/critical/i);
    await expect(result.getByRole("button", { name: /Start referral/ })).toBeVisible();
    await expect(result).toContainText("Before you treat");
    await expect(result.locator(".keyword-panel")).toContainText("nyīö");

    // Protocols start collapsed so the result stays short.
    await expect(result.locator('.protocol-item-header[aria-expanded="true"]')).toHaveCount(0);

    await result.getByRole("button", { name: "Save report" }).click();
    await expect(result.getByRole("button", { name: "Report saved" })).toBeVisible();

    await result.getByRole("button", { name: /Start referral/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a saved report shows up in the island overview", async ({ page }) => {
    await page.goto("/report");
    await loadExample(page, /example report/, /not drinking/);
    await page.getByRole("button", { name: "Check this report" }).click();
    await page.locator(".result-card").getByRole("button", { name: "Save report" }).click();
    await expect(page.getByRole("button", { name: "Report saved" })).toBeVisible();

    await page.goto("/overview");
    const saved = page.locator(".kpi-card, .card").filter({ hasText: "Reports saved" }).first();
    await expect(saved).toContainText("1");
  });
});

test.describe("Pass on an official notice", () => {
  test("a tsunami notice can be shown as an alert", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/notice");
    await expect(page.locator(".tab-group")).toHaveCount(0);
    await loadExample(page, /example notice/, /Tsunami/);
    await page.getByRole("button", { name: "Read this notice" }).click();
    const result = page.locator(".result-card");
    await expect(result).toBeVisible();
    await result.getByRole("button", { name: "Show as an alert" }).click();
    await expect(page).toHaveURL(/\/alert$/);
    expect(errors).toEqual([]);
  });
});

test.describe("Show an alert", () => {
  test("unapproved Nicobarese stays off the alert unless chosen", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/alert");
    await page.getByRole("radio", { name: /Cyclone warning/ }).click();
    await expect(page.locator(".announcer-preview")).toContainText("Cyclone warning");

    await page.getByRole("button", { name: "Show alert in English and Hindi" }).click();
    const overlay = page.getByRole("dialog", { name: "Full-screen broadcast" });
    await expect(overlay).toBeVisible();
    await expect(overlay).not.toContainText("Nicobarese");
    await overlay.getByRole("button", { name: "Stop showing alert" }).click();
    await expect(overlay).toBeHidden();

    await page.getByLabel("Also show Nicobarese words the council has not approved").check();
    await page.getByRole("button", { name: "Show alert with unapproved Nicobarese" }).click();
    await expect(overlay).toContainText("not approved by council");
    expect(errors).toEqual([]);
  });

  test("the text-message option is tucked under the button", async ({ page }) => {
    await page.goto("/alert");
    const sms = page.locator(".announcer-preview details", { hasText: "text message" });
    await expect(sms).toBeVisible();
    await expect(sms.getByRole("button", { name: "Send text message" })).toBeHidden();
    await sms.locator("summary").click();
    await expect(sms.getByRole("button", { name: "Send text message" })).toBeVisible();
  });
});

test.describe("Find Nicobarese words", () => {
  test("finds dictionary words and warns about missing 'not' @phone", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/words");
    await page.getByLabel("What do you need to say?").fill("Do not go to the sea");
    await page.getByRole("button", { name: "Find words" }).click();
    const panel = page.locator(".keyword-panel");
    await expect(panel).toContainText("chuh");
    await expect(panel).toContainText("mai");
    await expect(panel).toContainText("No word for");
    expect(errors).toEqual([]);
  });
});

test.describe("Translate two-way", () => {
  test("translates to and fro and opens large view @phone", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/translate");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Translate (Two-Way)");

    // English -> Nicobarese
    const textarea = page.locator(".translator-textarea");
    await textarea.fill("The child is vomiting");
    await page.getByRole("button", { name: "Send & translate" }).click();

    const turn1 = page.locator(".translator-turn").first();
    await expect(turn1).toBeVisible();
    await expect(turn1).toContainText("nyīö");
    await expect(turn1).toContainText("ku-vāv");

    // Reply in Nicobarese flips direction
    await turn1.getByRole("button", { name: /Reply in Nicobarese/ }).click();
    await expect(page.getByRole("button", { name: "Nicobarese → English" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Nicobarese -> English
    await textarea.fill("tö-ki-rööng ma-hūṅvö");
    await page.getByRole("button", { name: "Send & translate" }).click();

    const turn2 = page.locator(".translator-turn").nth(1);
    await expect(turn2).toBeVisible();
    await expect(turn2).toContainText("tidal wave");

    // Open large display overlay
    await turn2.getByRole("button", { name: "Show large" }).click();
    const overlay = page.getByRole("dialog", { name: "Large translation display" });
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("tidal wave");

    // Flip 180
    await overlay.getByRole("button", { name: /Flip/ }).click();
    await expect(page.locator(".translator-show-card")).toHaveClass(/translator-show-flipped/);

    // Close overlay
    await overlay.getByRole("button", { name: "Done" }).click();
    await expect(overlay).toBeHidden();

    expect(errors).toEqual([]);
  });
});

test.describe("Save a practice", () => {
  test("an example practice can be saved with consent", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/practice");
    await page.getByRole("button", { name: "Add an example practice" }).click();
    const note = page.getByPlaceholder(/stand-in remedy, recipe, or farming practice/);
    await note.fill(
      "PUBLISHED STAND-IN: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling leaves in water."
    );
    await page.getByRole("button", { name: /Extract & prepare consent/ }).click();
    await page.getByPlaceholder("Short descriptive title").fill("Leaf decoction for mild fever");
    await page.getByRole("button", { name: /Our community only/ }).click();
    await page.getByLabel(/I understand this is demo data/).check();
    await page.getByRole("button", { name: "Save to archive" }).click();
    await expect(page.getByText(/Saved "Leaf decoction for mild fever"/)).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("Learn Nicobarese", () => {
  test("flashcards and quiz load", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/learn");
    await expect(page.getByRole("button", { name: /Flashcards/ })).toBeVisible();
    await page.getByRole("button", { name: /Quick Quiz/ }).click();
    await expect(page.getByText(/Question|Quiz/).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("Sell island goods", () => {
  test("all product pictures load", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/marketplace");
    const images = page.locator("main img");
    await expect(images).toHaveCount(9);
    for (const img of await images.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("Header", () => {
  test("Go Offline switches the status", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Go Offline/i }).click();
    await expect(page.getByRole("status").first()).toContainText(/Offline, still working/);
  });

  test("the page never scrolls sideways @phone", async ({ page }) => {
    for (const path of ["/", "/report", "/translate", "/notice", "/alert", "/words", "/practice", "/learn", "/marketplace", "/overview", "/model-check"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `sideways scroll on ${path}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("Dictionary check before the model", () => {
  test("Nicobarese with a word outside the dictionary is not sent to the model", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/report");
    await page.getByRole("group", { name: "Input language" }).getByRole("button", { name: "Nicobarese" }).click();
    await page.locator("#intake-utterance").fill("chuh blorp");
    await page.getByRole("button", { name: "Translate and check" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "Not sent to the model" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('"blorp"');
    await expect(page.locator(".result-card")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("an English phrase with no dictionary word for 'not' gets no AI draft", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/learn");
    await page.getByRole("button", { name: /Try a phrase/ }).first().click();
    await page.getByPlaceholder("Type an everyday English phrase...").fill("Do not go to the sea");
    await page.getByRole("button", { name: /Translate to Nicobarese/ }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Not sent to the model" })).toContainText('"not"');
    expect(errors).toEqual([]);
  });

  test("the Nicobarese demo example still reaches the model", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/report");
    await loadExample(page, /example report/, /in Nicobarese/);
    await page.getByRole("button", { name: "Translate and check" }).click();
    await expect(page.locator(".result-card")).toBeVisible();
    await expect(page.getByText("Not sent to the model")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("synonyms widen the dictionary @phone", async ({ page }) => {
    await page.goto("/words");
    await page.getByLabel("What do you need to say?").fill("The kid is throwing up");
    await page.getByRole("button", { name: "Find words" }).click();
    const panel = page.locator(".keyword-panel");
    await expect(panel).toContainText("nyīö");
    await expect(panel).toContainText("(dictionary: child)");
    await expect(panel).toContainText("ku-vāv");
    await expect(panel).not.toContainText("No dictionary word for");
  });
});
