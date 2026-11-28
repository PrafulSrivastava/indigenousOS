import type { Direction, Island, Locale } from "../lib/model/types";

export interface DemoChip {
  id: string;
  label: string;
  utterance: string;
  direction: Direction;
  locale: Locale;
  island: Island;
  village: string;
}

export const DEMO_CHIPS: DemoChip[] = [
  {
    id: "demo_tsunami",
    label: "Tsunami warning (to tribe)",
    utterance:
      "Tsunami warning from INCOIS, waves 3 to 5 metres expected in 20 minutes, move coastal villages to higher ground, vessels to deep sea",
    direction: "to_tribe",
    locale: "en",
    island: "unknown",
    village: "",
  },
  {
    id: "demo_ration_notice",
    label: "Ration card notice (to tribe)",
    utterance:
      "Smart PDS 2.0: ration card holders must update incomplete Aadhaar-linked details at the Civil Supplies circle office by 15 December 2026 or services may be blocked",
    direction: "to_tribe",
    locale: "en",
    island: "nancowry",
    village: "",
  },
  {
    id: "demo_child_fever",
    label: "Child fever + danger sign (to mainland)",
    utterance:
      "3 year old boy, fever for 3 days, vomiting, not drinking, village Mus, Car Nicobar",
    direction: "to_mainland",
    locale: "en",
    island: "car_nicobar",
    village: "Mus",
  },
  {
    id: "demo_remedy_archive",
    label: "Published stand-in remedy (archive)",
    utterance:
      "PUBLISHED STAND-IN, not a new community recording: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling a handful of leaves in water. Source: published ethnomedicine survey of Car Nicobar.",
    direction: "archive",
    locale: "en",
    island: "car_nicobar",
    village: "",
  },
  {
    id: "demo_nicobarese_child_fever",
    label: "Nicobarese input → EN (child fever)",
    utterance:
      "[DEMO-NCB: ncb-child-fever] (Replace with live Nicobarese in local mode)",
    direction: "to_mainland",
    locale: "ncb",
    island: "car_nicobar",
    village: "Mus",
  },
];
