import { expect, test, type Page } from "@playwright/test";

// Ensure this test is always headed and slowed down even if invoked directly.
test.use({
  headless: false,
  launchOptions: {
    slowMo: Number(process.env.SHOWCASE_SLOW_MO ?? 650),
  },
});

const PAUSE_SCALE = Number(process.env.SHOWCASE_PAUSE_SCALE ?? 1);

async function pause(page: Page, ms = 1200) {
  await page.waitForTimeout(Math.round(ms * PAUSE_SCALE));
}

/**
 * Displays a small non-intrusive caption banner in the bottom-right corner
 * so a human watching the headed browser can follow each use case.
 */
async function showCaption(page: Page, step: string, detail: string) {
  await page.evaluate(
    ({ step, detail }) => {
      const id = "__showcase_caption__";
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement("div");
        el.id = id;
        Object.assign(el.style, {
          position: "fixed",
          right: "20px",
          bottom: "20px",
          zIndex: "2147483647",
          maxWidth: "420px",
          padding: "12px 16px",
          borderRadius: "12px",
          background: "rgba(17, 24, 39, 0.92)",
          color: "#f9fafb",
          fontFamily: "system-ui, -apple-system, sans-serif",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.28)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          pointerEvents: "none",
          lineHeight: "1.4",
        });
        document.body.appendChild(el);
      }
      el.innerHTML = `<div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#93c5fd;font-weight:700;margin-bottom:4px;">${step}</div><div style="font-size:14px;font-weight:500;">${detail}</div>`;
    },
    { step, detail }
  );
}

async function loadExample(page: Page, summary: RegExp, chip: RegExp) {
  await page.locator("details.demo-details summary", { hasText: summary }).click();
  await page.locator(".demo-chips-bar .demo-chip", { hasText: chip }).click();
}

test("TribalOS — guided showcase of main use cases", async ({ page }) => {
  // ---------------------------------------------------------------------------
  // 1. Home screen
  // ---------------------------------------------------------------------------
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What do you need to do?" })).toBeVisible();
  await showCaption(
    page,
    "1 / 8 · Home",
    "One-task-at-a-time launcher for Car Nicobar field workers and villagers."
  );
  await pause(page, 1800);

  // ---------------------------------------------------------------------------
  // 2. Report an illness or injury (Clinical Triage + Referral)
  // ---------------------------------------------------------------------------
  await page.locator('[data-task="report"]').click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Report an illness or injury/);
  await showCaption(
    page,
    "2 / 8 · Report an illness or injury",
    "Loading a pediatric danger-sign report and checking urgency offline."
  );
  await pause(page, 1000);

  await loadExample(page, /example report/, /not drinking/);
  await pause(page, 900);
  await page.getByRole("button", { name: "Check this report" }).click();

  const reportResult = page.locator(".result-card");
  await expect(reportResult).toBeVisible();
  await expect(reportResult).toContainText(/critical/i);
  await expect(reportResult.locator(".keyword-panel")).toContainText("nyīö");
  await showCaption(
    page,
    "2 / 8 · Critical triage result",
    "Flagged Critical with 'Before you treat' guidance and verified Nicobarese keywords."
  );
  await pause(page, 1800);

  await reportResult.getByRole("button", { name: "Save report" }).click();
  await expect(reportResult.getByRole("button", { name: "Report saved" })).toBeVisible();
  await pause(page, 800);

  await reportResult.getByRole("button", { name: /Start referral/ }).click();
  const referralDialog = page.getByRole("dialog");
  await expect(referralDialog).toBeVisible();
  await showCaption(
    page,
    "2 / 8 · Referral handoff",
    "Structured referral summary ready for the medical officer."
  );
  await pause(page, 1800);
  await page.keyboard.press("Escape");
  if (await referralDialog.isVisible()) {
    const closeBtn = referralDialog.getByRole("button", { name: /Close|Cancel/i }).first();
    if (await closeBtn.isVisible()) await closeBtn.click();
  }

  // ---------------------------------------------------------------------------
  // 3. Pass on an official notice -> Show an alert
  // ---------------------------------------------------------------------------
  await page.getByLabel("Switch task").selectOption("/notice");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Pass on an official notice/);
  await showCaption(
    page,
    "3 / 8 · Pass on an official notice",
    "Turning an official Tsunami advisory into a short village-ready alert."
  );
  await pause(page, 1000);

  await loadExample(page, /example notice/, /Tsunami/);
  await pause(page, 800);
  await page.getByRole("button", { name: "Read this notice" }).click();
  await expect(page.locator(".result-card")).toBeVisible();
  await pause(page, 1400);

  await page.locator(".result-card").getByRole("button", { name: "Show as an alert" }).click();
  await expect(page).toHaveURL(/\/alert$/);
  await showCaption(
    page,
    "3 / 8 · Show an alert to the village",
    "Full-screen broadcast in English & Hindi — unapproved Nicobarese stays off by default."
  );
  await pause(page, 1000);

  await page.getByRole("radio", { name: /Cyclone warning/ }).click();
  await pause(page, 800);
  await page.getByRole("button", { name: "Show alert in English and Hindi" }).click();
  const alertOverlay = page.getByRole("dialog", { name: "Full-screen broadcast" });
  await expect(alertOverlay).toBeVisible();
  await expect(alertOverlay).not.toContainText("Nicobarese");
  await pause(page, 1800);
  await alertOverlay.getByRole("button", { name: "Stop showing alert" }).click();
  await expect(alertOverlay).toBeHidden();

  await page.getByLabel("Also show Nicobarese words the council has not approved").check();
  await pause(page, 700);
  await page.getByRole("button", { name: "Show alert with unapproved Nicobarese" }).click();
  await expect(alertOverlay).toContainText("not approved by council");
  await showCaption(
    page,
    "3 / 8 · Opt-in unapproved Nicobarese",
    "Explicitly labeled as not approved by the tribal council."
  );
  await pause(page, 1800);
  await alertOverlay.getByRole("button", { name: "Stop showing alert" }).click();

  // ---------------------------------------------------------------------------
  // 4. Find Nicobarese words (Dictionary + Safety Gate + Synonyms)
  // ---------------------------------------------------------------------------
  await page.getByLabel("Switch task").selectOption("/words");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Find Nicobarese words/);
  await showCaption(
    page,
    "4 / 8 · Find Nicobarese words",
    "Dictionary lookup warns immediately when a critical word like 'not' is missing."
  );
  await pause(page, 900);

  const wordsInput = page.getByLabel("What do you need to say?");
  await wordsInput.fill("Do not go to the sea");
  await page.getByRole("button", { name: "Find words" }).click();
  const keywordPanel = page.locator(".keyword-panel");
  await expect(keywordPanel).toContainText("chuh");
  await expect(keywordPanel).toContainText("mai");
  await expect(keywordPanel).toContainText("No word for");
  await pause(page, 1800);

  await showCaption(
    page,
    "4 / 8 · Everyday synonym matching",
    "Plain English ('kid', 'throwing up') maps cleanly to verified dictionary entries."
  );
  await wordsInput.fill("The kid is throwing up");
  await page.getByRole("button", { name: "Find words" }).click();
  await expect(keywordPanel).toContainText("nyīö");
  await expect(keywordPanel).toContainText("ku-vāv");
  await pause(page, 1800);

  // ---------------------------------------------------------------------------
  // 5. Learn Nicobarese (Flashcards + Quiz)
  // ---------------------------------------------------------------------------
  await page.getByLabel("Switch task").selectOption("/learn");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Learn/);
  await showCaption(
    page,
    "5 / 8 · Learn Nicobarese",
    "Interactive Car Nicobarese flashcards and quick quizzes for new field workers."
  );
  await pause(page, 1200);

  const flashcard = page.getByRole("region", { name: "Car Dictionary Flashcard" });
  await expect(flashcard).toBeVisible();
  await flashcard.click();
  await pause(page, 1500);

  await page.getByRole("button", { name: /Quick Quiz/ }).click();
  await expect(page.getByText(/Question|Quiz/).first()).toBeVisible();
  await pause(page, 1500);

  // ---------------------------------------------------------------------------
  // 6. Save a remedy, recipe or practice (Consent-first Archive)
  // ---------------------------------------------------------------------------
  await page.getByLabel("Switch task").selectOption("/practice");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Save a remedy, recipe or practice/
  );
  await showCaption(
    page,
    "6 / 8 · Save a practice (Consent-first)",
    "Recording community knowledge locally with explicit community-only permissions."
  );
  await pause(page, 1000);

  await page.getByRole("button", { name: "Add an example practice" }).click();
  await page
    .getByPlaceholder(/stand-in remedy, recipe, or farming practice/)
    .fill(
      "PUBLISHED STAND-IN: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling leaves in water."
    );
  await page.getByRole("button", { name: /Extract & prepare consent/ }).click();
  await page.getByPlaceholder("Short descriptive title").fill("Leaf decoction for mild fever");
  await page.getByRole("button", { name: /Our community only/ }).click();
  await page.getByLabel(/I understand this is demo data/).check();
  await page.getByRole("button", { name: "Save to archive" }).click();
  await expect(page.getByText(/Saved "Leaf decoction for mild fever"/)).toBeVisible();
  await pause(page, 1600);

  // ---------------------------------------------------------------------------
  // 7. Sell island goods (Artisan Marketplace + Transparent Payout Split)
  // ---------------------------------------------------------------------------
  await page.getByLabel("Switch task").selectOption("/marketplace");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Sell island goods/);
  await showCaption(
    page,
    "7 / 8 · Sell island goods",
    "GI-certified island crafts with an 80% artisan / 15% infrastructure / 5% hub split."
  );
  await pause(page, 1400);

  const firstOrderBtn = page.getByRole("button", { name: /View provenance & order/ }).first();
  await firstOrderBtn.scrollIntoViewIfNeeded();
  await firstOrderBtn.click();
  await expect(page.getByText(/Transparent Payout Breakdown/)).toBeVisible();
  await pause(page, 1600);

  await page.getByRole("button", { name: /Place Demo Order/ }).click();
  await expect(page.getByText("Order Placed Successfully")).toBeVisible();
  await pause(page, 1500);
  await page.getByRole("button", { name: "Return to catalog" }).click();

  // ---------------------------------------------------------------------------
  // 8. Offline Mode & Island Overview Dashboard
  // ---------------------------------------------------------------------------
  await showCaption(
    page,
    "8 / 8 · Offline-first & Island Overview",
    "Switching to offline mode — saved reports and surveillance stay available on-device."
  );
  await page.getByRole("button", { name: /Go Offline/i }).click();
  await expect(page.getByRole("status").first()).toContainText(/Offline, still working/);
  await pause(page, 1000);

  await page.getByLabel("Switch task").selectOption("/overview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Island overview/);
  const savedCard = page.locator(".kpi-card, .card").filter({ hasText: "Reports saved" }).first();
  await expect(savedCard).toContainText("1");
  await showCaption(
    page,
    "Showcase complete",
    "All 8 TribalOS flows verified — working fully offline."
  );
  await pause(page, 2200);
});
