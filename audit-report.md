# indigenous OS intake audit

Quick audit of `http://localhost:5173/` on 28 November 2026, scored by four auditors (UX, visual, accessibility, content). Source: `.scaff/audits/a-2dc526ee`.

**Overall 82 / 100.** The page is readable and on the paper-and-ink system. The failures are operational: a keyboard user cannot see focus, a field worker can lose the island, and the action that finishes the job is easy to miss and silent when it runs.

| Area | Score |
| --- | --- |
| UX flows | 70 |
| Visual UI | 85 |
| Accessibility | 85 |
| Content and performance | 89 |

14 findings: 1 critical, 6 major, 7 minor. Several describe the same three problems.

## Fix first

### 1. Show focus on every control

Accessibility, critical. WCAG 2.4.7.

Tab order is fine. Focus is not. The home link, Pretend offline, Car Nicobar, the language and sample buttons, and the note field draw no ring. Only the primary nav and the direction tabs do. A keyboard user cannot tell which control is active.

Add a 3px `:focus-visible` ring in `ring` at 50% on every link, button, and field, offset so the pill radius does not clip it. Do not leave it to the browser default.

![Focus is missing on the home link and header controls](.scaff/audits/a-2dc526ee/shots/a11y-1.jpg)

### 2. Stop changing the island without saying so

UX and content, major. Three findings, one failure.

- Opening Intake, or the home link, resets Car Nicobar to Unknown / All Islands. Home and `/intake` are the same screen and do not share the island.
- “Tsunami warning (to tribe)” resets the island to Unknown with no message.
- “Child fever + danger sign (to mainland)” switches the island to Car Nicobar, then scrolls, and the button never names the island.

A note can be logged against the wrong council. Keep the chosen island across Home and Intake. Samples that only fill text must not touch the island. If a sample must set an island, put that island on the button and confirm the change.

![Tsunami sample changed the island with no notice](.scaff/audits/a-2dc526ee/shots/content-1.jpg)

### 3. Keep Extract meaning on the first screen, then show a result

UX and visual, major. Three findings, one broken finish.

On a 648×764 view the sticky header is 156px. Dictate and Extract meaning sit at the bottom edge; about 11px of the primary button is visible. After a click the page grows and scrolls, and nothing says whether extraction worked. There is no Verify or Log step, and the console is clean, so the worker cannot tell what to do next.

Shorten the header to one row, or collapse the sample chips, so the note and Extract meaning sit in the first screen. After extract, scroll a result or a specific error into view, then offer Verify phrase IDs and Log note.

The ink pill used for Intake, To mainland, and Extract meaning is the same fill. Give the H1 weight 600, or a size step above the nav, so the task outranks the chrome. Keep one filled style for the action that finishes the job.

![Extract meaning is clipped under the header](.scaff/audits/a-2dc526ee/shots/visual-1.jpg)

## Then clean the language

Minor, but it sits on the field-worker screen.

- Drop `ncb`, `EN`, and `en-IN` from visible labels. Use “Nicobarese to English” and “Dictate in English”.
- The note label names English and Hindi and omits Nicobarese. Match the label to the languages the form accepts, mark the note required, and say why Extract meaning is disabled.
- “Eval”, “phrase IDs”, and “Model: local” are internal. Prefer “Checks”, a plain intro (“Turn a field note into a checked alert you can send offline”), and “On this device”.
- “Archive” is both a direction tab and a nav destination. Rename the tab (“Save locally” or “For the record”).

## Then lock the visual scale

Minor. The system is already close.

- Sizes in use are 11, 11.69, 15, 15.94, 18, and 34px. Use 11 for mono eyebrows, 15 for controls, 17 for body and lede, 32 for the page title. Drop the fractional sizes.
- Two control roles only: a 40px pill at 15px for nav and actions, and one 32px chip for language and samples. Header controls share one height and one baseline. Pretend offline is 24px beside Car Nicobar at 32px.
- Dictate is `#f7f7f7` on `#f7f4ef`, so it barely reads as a control. Give it a hairline or `secondary`. Selected language should use the same ink fill as the selected tab, not a pale blue that matches the sample chips.
- Left-align the language row with the form column. One 16px gap between sections, 8px inside a chip group, at least 8px between the title and the lede.

## What is already working

Contrast on paper and ink is sound. Tab order is sensible. The console was clean. Content score is the highest of the four because most copy is plain once the codes are ignored. Visual score holds because the page is already on one paper, one ink, and pill controls. The score drops on the finish of the intake task, not on the look of the chrome.
