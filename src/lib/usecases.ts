/**
 * The use cases of indigenous OS. Each one is its own route and its own screen;
 * the app shows one at a time and the user switches from the home screen or
 * the task switcher. Names here are the single source of UI vocabulary.
 */
export type UseCaseId =
  | "report"
  | "translate"
  | "notice"
  | "alert"
  | "practice"
  | "words"
  | "learn"
  | "market"
  | "overview"
  | "model-check";

export interface UseCase {
  id: UseCaseId;
  path: string;
  /** Short name, used in the switcher and the header. */
  title: string;
  /** What the person wants to do, in their words. */
  action: string;
  /** One line on what happens. */
  blurb: string;
  /** "everyday" tasks are shown first; "staff" tasks are for officers and reviewers. */
  group: "everyday" | "staff";
  /** Home card: the title and one line. Kept short on purpose. */
  cardTitle: string;
  cardLine: string;
  /** Home card treatment, so tasks can be told apart at a glance. */
  tone: "primary" | "dark" | "blue" | "dictionary" | "green" | "paper" | "photo" | "staff";
}

export const USE_CASES: UseCase[] = [
  {
    id: "report",
    path: "/report",
    title: "Report illness",
    action: "Report an illness or injury",
    blurb: "Write what the person said. See how urgent it is and what to do.",
    group: "everyday",
    cardTitle: "Report an illness or injury",
    cardLine: "See how urgent it is and what to do.",
    tone: "primary",
  },
  {
    id: "translate",
    path: "/translate",
    title: "Translate",
    action: "Translate two-way",
    blurb: "Back-and-forth English and Car Nicobarese communication, offline-first.",
    group: "everyday",
    cardTitle: "Translate two-way",
    cardLine: "English ↔ Car Nicobarese.",
    tone: "blue",
  },
  {
    id: "notice",
    path: "/notice",
    title: "Pass on a notice",
    action: "Pass on an official notice",
    blurb: "Turn a government notice or warning into a short message for the village.",
    group: "everyday",
    cardTitle: "Pass on a notice",
    cardLine: "From an official source.",
    tone: "blue",
  },
  {
    id: "alert",
    path: "/alert",
    title: "Show an alert",
    action: "Show an alert to the village",
    blurb: "Pick a ready-made alert and show it full screen in English and Hindi.",
    group: "everyday",
    cardTitle: "Show an alert",
    cardLine: "Full screen, to the village.",
    tone: "dark",
  },
  {
    id: "practice",
    path: "/practice",
    title: "Save a practice",
    action: "Save a remedy, recipe or practice",
    blurb: "Keep community knowledge on this device, with the owner's permission.",
    group: "everyday",
    cardTitle: "Save a practice",
    cardLine: "Remedies, recipes, farming.",
    tone: "paper",
  },
  {
    id: "words",
    path: "/words",
    title: "Find words",
    action: "Find Nicobarese words",
    blurb: "Type an English sentence and see which words are in the dictionary.",
    group: "everyday",
    cardTitle: "Find Nicobarese words",
    cardLine: "From the dictionary.",
    tone: "dictionary",
  },
  {
    id: "learn",
    path: "/learn",
    title: "Learn Nicobarese",
    action: "Learn Nicobarese phrases",
    blurb: "Flashcards and a short quiz for new workers and volunteers.",
    group: "everyday",
    cardTitle: "Learn Nicobarese",
    cardLine: "Flashcards and a quiz.",
    tone: "green",
  },
  {
    id: "market",
    path: "/marketplace",
    title: "Sell island goods",
    action: "Sell island goods to the mainland",
    blurb: "List coconut oil, mats and crafts for mainland buyers, with community safeguards.",
    group: "everyday",
    cardTitle: "Sell island goods",
    cardLine: "To mainland buyers.",
    tone: "photo",
  },
  {
    id: "overview",
    path: "/overview",
    title: "Island overview",
    action: "See reports across the island",
    blurb: "Saved reports, possible outbreaks and supplies. For medical officers.",
    group: "staff",
    cardTitle: "Island overview",
    cardLine: "Reports, outbreaks, texts waiting.",
    tone: "staff",
  },
  {
    id: "model-check",
    path: "/model-check",
    title: "Model check",
    action: "Check the language model",
    blurb: "Accuracy of the on-device model. For reviewers and developers.",
    group: "staff",
    cardTitle: "Model check",
    cardLine: "Base and tuned model results.",
    tone: "staff",
  },
];

export function useCaseForPath(pathname: string): UseCase | null {
  return USE_CASES.find((u) => u.path === pathname) ?? null;
}

const LAST_KEY = "indigenous-os:last-task";

export function rememberUseCase(id: UseCaseId): void {
  try {
    window.localStorage.setItem(LAST_KEY, id);
  } catch {
    // storage unavailable: the app still works, it just will not remember
  }
}

export function lastUseCase(): UseCase | null {
  try {
    const id = window.localStorage.getItem(LAST_KEY);
    return USE_CASES.find((u) => u.id === id) ?? null;
  } catch {
    return null;
  }
}
