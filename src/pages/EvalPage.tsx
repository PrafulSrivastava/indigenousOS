import { AlertCircle, BarChart3, CheckCircle2, Clock, FileWarning } from "lucide-react";
import type { EvalResults } from "../lib/model/types";
import rawEvalResults from "../data/eval-results.json";

const evalResults = rawEvalResults as EvalResults;

function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${(value * 100).toFixed(1)}%`;
}

function formatDelta(
  base: number | null | undefined,
  tuned: number | null | undefined
): string | null {
  if (
    base === null ||
    base === undefined ||
    tuned === null ||
    tuned === undefined ||
    Number.isNaN(base) ||
    Number.isNaN(tuned)
  ) {
    return null;
  }
  const diff = (tuned - base) * 100;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${diff.toFixed(1)}pp`;
}

function formatGeneratedAt(value: string | null): string {
  if (!value) return "Pending";
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  return new Date(parsed).toLocaleString();
}

export function EvalPage() {
  const isPending = evalResults.status === "pending";
  const hasCloudModel = Boolean(evalResults.models.cloud);
  const hasAnyCloudValue = evalResults.metrics.some(
    (metric) => metric.cloud !== null && metric.cloud !== undefined
  );
  const showCloudColumn = hasCloudModel && (hasAnyCloudValue || isPending);

  const pageTitle = showCloudColumn
    ? "Base vs tuned vs cloud, held-out set"
    : "Base vs tuned, held-out set";

  const displayedFailures = (evalResults.failures ?? []).slice(0, 5);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "1rem",
        }}
      >
        <div>
          <span
            className="t-mono-12uc"
            style={{ color: "var(--text-muted)", display: "block", marginBottom: "0.35rem" }}
          >
            Screen 5 · Offline Model Evaluation
          </span>
          <h1 className="t-display-32" style={{ margin: 0 }}>
            {pageTitle}
          </h1>
          <p
            className="t-sans-14"
            style={{ color: "var(--text-muted)", margin: "0.35rem 0 0" }}
          >
            Loaded directly from <code>src/data/eval-results.json</code> with zero hard-coded
            metrics.
          </p>
        </div>

        <span className={isPending ? "chip chip-warn" : "chip chip-low"}>
          {isPending ? (
            <>
              <Clock size={12} strokeWidth={1.5} />
              Status: Pending
            </>
          ) : (
            <>
              <CheckCircle2 size={12} strokeWidth={1.5} />
              Status: Complete
            </>
          )}
        </span>
      </div>

      {/* Pending banner */}
      {isPending && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "0.75rem",
            padding: "1rem 1.25rem",
            borderRadius: "var(--radius-xl)",
            backgroundColor: "var(--status-warn-bg)",
            color: "var(--status-warn-text)",
            border: "1px solid var(--status-warn-border)",
          }}
        >
          <AlertCircle
            size={18}
            strokeWidth={1.5}
            style={{ flexShrink: 0, marginTop: "0.1rem" }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <span className="t-display-14m">
              Evaluation results are pending from the Distil eval run.
            </span>
            <span className="t-sans-14">
              The table below shows the live metric schema with <code>—</code> placeholders.
              Replacing <code>src/data/eval-results.json</code> and rebuilding populates all
              numbers automatically.
            </span>
          </div>
        </div>
      )}

      {/* Summary Metadata Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
        }}
      >
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Held-out examples (n)
          </span>
          <div className="t-mono-32" style={{ marginTop: "0.5rem" }}>
            {evalResults.n}
          </div>
        </div>

        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Split
          </span>
          <div
            className="t-display-20"
            style={{ marginTop: "0.5rem", fontFamily: "var(--font-mono)" }}
          >
            {evalResults.split}
          </div>
        </div>

        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Generated at
          </span>
          <div className="t-display-14m" style={{ marginTop: "0.625rem" }}>
            {formatGeneratedAt(evalResults.generatedAt)}
          </div>
        </div>
      </div>

      {evalResults.notes && (
        <div
          className="card"
          style={{
            padding: "1rem 1.25rem",
            backgroundColor: "var(--background)",
          }}
        >
          <span
            className="t-mono-12uc"
            style={{ color: "var(--text-muted)", display: "block", marginBottom: "0.35rem" }}
          >
            Run Notes
          </span>
          <p className="t-sans-14" style={{ margin: 0 }}>
            {evalResults.notes}
          </p>
        </div>
      )}

      {/* Metrics Table */}
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <BarChart3 size={18} strokeWidth={1.5} />
          <h2 className="t-display-20" style={{ margin: 0 }}>
            Held-Out Metrics
          </h2>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: showCloudColumn ? "620px" : "480px",
            }}
          >
            <thead>
              <tr style={{ borderBottom: "1px solid var(--divider)", textAlign: "left" }}>
                <th style={{ padding: "0.75rem 0.75rem 0.75rem 0" }}>
                  <span className="t-sans-12uc" style={{ color: "var(--text-muted)" }}>
                    Metric
                  </span>
                </th>
                <th style={{ padding: "0.75rem", textAlign: "right" }}>
                  <div className="t-sans-12uc" style={{ color: "var(--text-muted)" }}>
                    Base
                  </div>
                  <div
                    className="t-sans-12"
                    style={{ color: "var(--text-muted)", fontWeight: 400, marginTop: "0.2rem" }}
                  >
                    {evalResults.models.base.name}
                  </div>
                </th>
                <th style={{ padding: "0.75rem", textAlign: "right" }}>
                  <div className="t-sans-12uc" style={{ color: "var(--text-default)" }}>
                    Tuned
                  </div>
                  <div
                    className="t-sans-12"
                    style={{ color: "var(--text-muted)", fontWeight: 400, marginTop: "0.2rem" }}
                  >
                    {evalResults.models.tuned.name}
                  </div>
                </th>
                {showCloudColumn && (
                  <th style={{ padding: "0.75rem 0 0.75rem 0.75rem", textAlign: "right" }}>
                    <div className="t-sans-12uc" style={{ color: "var(--text-muted)" }}>
                      Cloud
                    </div>
                    <div
                      className="t-sans-12"
                      style={{
                        color: "var(--text-muted)",
                        fontWeight: 400,
                        marginTop: "0.2rem",
                      }}
                    >
                      {evalResults.models.cloud?.name ?? "Cloud reference"}
                    </div>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {evalResults.metrics.map((metric) => {
                const delta = formatDelta(metric.base, metric.tuned);
                const improved =
                  metric.base !== null &&
                  metric.tuned !== null &&
                  metric.tuned > metric.base;
                return (
                  <tr
                    key={metric.id}
                    style={{ borderBottom: "1px solid var(--divider)" }}
                  >
                    <td style={{ padding: "0.875rem 0.75rem 0.875rem 0" }}>
                      <div className="t-display-14m">{metric.label}</div>
                      <div className="t-mono-12uc" style={{ color: "var(--text-muted)", marginTop: "0.2rem" }}>
                        {metric.id}
                      </div>
                    </td>
                    <td
                      className="t-mono-12uc"
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "right",
                        fontSize: "0.875rem",
                      }}
                    >
                      {formatScore(metric.base)}
                    </td>
                    <td
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "right",
                      }}
                    >
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          gap: "0.5rem",
                        }}
                      >
                        <span
                          className="t-mono-12uc"
                          style={{
                            fontSize: "0.875rem",
                            fontWeight: 600,
                          }}
                        >
                          {formatScore(metric.tuned)}
                        </span>
                        {delta && (
                          <span className={improved ? "chip chip-low" : "chip"}>
                            {delta}
                          </span>
                        )}
                      </div>
                    </td>
                    {showCloudColumn && (
                      <td
                        className="t-mono-12uc"
                        style={{
                          padding: "0.875rem 0 0.875rem 0.75rem",
                          textAlign: "right",
                          fontSize: "0.875rem",
                        }}
                      >
                        {formatScore(metric.cloud)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p
          className="t-sans-12"
          style={{ margin: 0, color: "var(--text-muted)", paddingTop: "0.25rem" }}
        >
          Held-out examples were not used in training.
        </p>
      </section>

      {/* Failures Section */}
      {displayedFailures.length > 0 && (
        <section
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileWarning size={18} strokeWidth={1.5} />
            <h2 className="t-display-20" style={{ margin: 0 }}>
              Example Failures ({displayedFailures.length})
            </h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
            {displayedFailures.map((failure) => (
              <div
                key={`${failure.id}-${failure.model}`}
                style={{
                  padding: "1rem",
                  borderRadius: "var(--radius-xl)",
                  backgroundColor: "var(--background)",
                  border: "1px solid var(--divider)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.625rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span className="chip">{failure.id}</span>
                  <span className="chip chip-warn">Model: {failure.model}</span>
                </div>

                <p className="t-sans-14" style={{ margin: 0 }}>
                  &ldquo;{failure.utterance}&rdquo;
                </p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      padding: "0.75rem",
                      borderRadius: "var(--radius-lg)",
                      backgroundColor: "var(--status-low-bg)",
                      border: "1px solid var(--status-low-border)",
                    }}
                  >
                    <span
                      className="t-mono-12uc"
                      style={{ color: "var(--status-low-text)", display: "block", marginBottom: "0.35rem" }}
                    >
                      Expected
                    </span>
                    <pre
                      className="t-sans-12"
                      style={{
                        margin: 0,
                        fontFamily: "var(--font-mono)",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {JSON.stringify(failure.expected, null, 2)}
                    </pre>
                  </div>

                  <div
                    style={{
                      padding: "0.75rem",
                      borderRadius: "var(--radius-lg)",
                      backgroundColor: "var(--status-critical-bg)",
                      border: "1px solid var(--status-critical-border)",
                    }}
                  >
                    <span
                      className="t-mono-12uc"
                      style={{
                        color: "var(--status-critical-text)",
                        display: "block",
                        marginBottom: "0.35rem",
                      }}
                    >
                      Predicted
                    </span>
                    <pre
                      className="t-sans-12"
                      style={{
                        margin: 0,
                        fontFamily: "var(--font-mono)",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {JSON.stringify(failure.predicted, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default EvalPage;
