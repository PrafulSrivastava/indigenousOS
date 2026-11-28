import { useState } from "react";
import { Search } from "lucide-react";
import { KeywordPanel } from "../components/KeywordPanel";
import { DICTIONARY_COUNT } from "../lib/dictionary/lookup";

const EXAMPLES = [
  "Do not go to the sea",
  "The child is vomiting",
  "Gather at the church",
  "A tidal wave is coming",
];

export function WordsPage() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  const submit = (value: string) => {
    setDraft(value);
    setQuery(value.trim());
  };

  return (
    <div className="split-layout">
      <div className="page-header split-full" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="t-display-32 page-title">Find Nicobarese words</h1>
          <p className="t-sans-14 page-subtitle">
            English to Car Nicobarese, from the dictionary stored on this device.
          </p>
        </div>
      </div>

      <form
        className="stack-sm"
        onSubmit={(e) => {
          e.preventDefault();
          submit(draft);
        }}
      >
        <label htmlFor="words-input" className="field-label-plain">
          What do you need to say?
        </label>
        <div className="search-field">
          <input
            id="words-input"
            type="text"
            className="search-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a short English sentence"
            autoComplete="off"
          />
          <button type="submit" className="search-button" aria-label="Find words">
            <Search size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="row-wrap">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="demo-chip"
              onClick={() => submit(ex)}
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {query ? (
        <KeywordPanel text={query} large />
      ) : (
        <div className="empty-state">
          Type a sentence to see which of its words are in the dictionary.
        </div>
      )}

      <p className="t-sans-12 muted split-full" style={{ margin: 0 }}>
        Source: V. R. Rajasingh, Nicobarese-Hindi-English Dictionary (2019). {DICTIONARY_COUNT}{" "}
        Car (Pū) words, machine-parsed and not yet checked by a Nicobarese speaker. Single
        words only; this screen never writes Nicobarese sentences.
      </p>
    </div>
  );
}
