import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Package,
  Radio,
  RefreshCw,
  Send,
  Ship,
  Stethoscope,
} from "lucide-react";
import type {
  BroadcastRecord,
  Domain,
  EncounterRecord,
  Island,
  OutboxMessage,
  StockDemoData,
} from "../lib/model/types";
import {
  exportAllData,
  ISLAND_LABELS,
  listBroadcasts,
  listEncounters,
  listOutboxMessages,
} from "../lib/db";
import { flushOutbox } from "../lib/vonage/client";
import { UrgencyBadge } from "../components/UrgencyBadge";
import rawStockDemo from "../data/stock-demo.json";

const stockData = rawStockDemo as StockDemoData;

const DOMAIN_ORDER: Domain[] = [
  "health",
  "hazard",
  "legal_welfare",
  "knowledge_practice",
  "other",
];

const DOMAIN_LABELS: Record<Domain, string> = {
  health: "Health",
  hazard: "Hazard",
  legal_welfare: "Legal / Welfare",
  knowledge_practice: "Knowledge & Practice",
  other: "Other",
};

const ISLAND_ORDER: Island[] = [
  "car_nicobar",
  "nancowry",
  "katchal",
  "teressa",
  "great_nicobar",
  "unknown",
];

interface ClusterAlert {
  id: string;
  kind: "health" | "hazard";
  title: string;
  detail: string;
  count: number;
  island: Island;
  village?: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function detectClusters(encounters: EncounterRecord[]): ClusterAlert[] {
  const now = Date.now();
  const recent = encounters.filter((e) => {
    const ts = Date.parse(e.createdAt);
    return Number.isFinite(ts) && now - ts <= SEVEN_DAYS_MS;
  });

  const clusters: ClusterAlert[] = [];

  // Rule 1: 3+ health encounters in the same village within 7 days
  const healthByVillage = new Map<
    string,
    { island: Island; village: string; count: number }
  >();
  for (const enc of recent) {
    if (enc.card.domain !== "health") continue;
    const villageName = enc.village.trim();
    if (!villageName) continue;
    const key = `${enc.island}::${villageName.toLowerCase()}`;
    const existing = healthByVillage.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      healthByVillage.set(key, {
        island: enc.island,
        village: villageName,
        count: 1,
      });
    }
  }
  for (const [key, item] of healthByVillage.entries()) {
    if (item.count >= 3) {
      clusters.push({
        id: `health-${key}`,
        kind: "health",
        title: `${item.village} (${ISLAND_LABELS[item.island]})`,
        detail: `${item.count} health encounters in the same village within 7 days`,
        count: item.count,
        island: item.island,
        village: item.village,
      });
    }
  }

  // Rule 2: 2+ hazard encounters on the same island within 7 days
  const hazardByIsland = new Map<Island, number>();
  for (const enc of recent) {
    if (enc.card.domain !== "hazard") continue;
    hazardByIsland.set(enc.island, (hazardByIsland.get(enc.island) ?? 0) + 1);
  }
  for (const [island, count] of hazardByIsland.entries()) {
    if (count >= 2) {
      clusters.push({
        id: `hazard-${island}`,
        kind: "hazard",
        title: ISLAND_LABELS[island],
        detail: `${count} hazard encounters on the same island within 7 days`,
        count,
        island,
      });
    }
  }

  return clusters;
}

function truncateExcerpt(text: string, maxLen = 140): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function DashboardPage() {
  const [encounters, setEncounters] = useState<EncounterRecord[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastRecord[]>([]);
  const [outbox, setOutbox] = useState<OutboxMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const [flushStatus, setFlushStatus] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [encList, bcastList, outboxList] = await Promise.all([
        listEncounters(),
        listBroadcasts(),
        listOutboxMessages(),
      ]);
      setEncounters(encList);
      setBroadcasts(bcastList);
      setOutbox(outboxList);
    } finally {
      setLoading(false);
    }
  };

  const handleFlushOutbox = async () => {
    setIsFlushing(true);
    setFlushStatus(null);
    try {
      const res = await flushOutbox();
      setFlushStatus(
        `Outbox flushed: ${res.sent} sent, ${res.failed} failed (${res.remaining} remaining).`
      );
      const updated = await listOutboxMessages();
      setOutbox(updated);
    } catch (err) {
      setFlushStatus(
        err instanceof Error ? err.message : "Failed to flush outbox"
      );
    } finally {
      setIsFlushing(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const payload = await exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tribal-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const countsByIsland = useMemo(() => {
    const map = new Map<Island, number>();
    for (const island of ISLAND_ORDER) map.set(island, 0);
    for (const enc of encounters) {
      map.set(enc.island, (map.get(enc.island) ?? 0) + 1);
    }
    return ISLAND_ORDER.map((island) => ({
      island,
      label: ISLAND_LABELS[island],
      count: map.get(island) ?? 0,
    })).filter((row) => row.count > 0 || row.island !== "unknown");
  }, [encounters]);

  const countsByDomain = useMemo(() => {
    const map = new Map<Domain, number>();
    for (const domain of DOMAIN_ORDER) map.set(domain, 0);
    for (const enc of encounters) {
      map.set(enc.card.domain, (map.get(enc.card.domain) ?? 0) + 1);
    }
    return DOMAIN_ORDER.map((domain) => ({
      domain,
      label: DOMAIN_LABELS[domain],
      count: map.get(domain) ?? 0,
    }));
  }, [encounters]);

  const maxIslandCount = Math.max(1, ...countsByIsland.map((r) => r.count));
  const maxDomainCount = Math.max(1, ...countsByDomain.map((r) => r.count));

  const clusters = useMemo(() => detectClusters(encounters), [encounters]);

  const awaitingMedicalOfficer = useMemo(
    () =>
      encounters.filter(
        (e) =>
          e.card.needs_review === true ||
          (e.card.domain === "health" && e.card.urgency === "critical")
      ),
    [encounters]
  );

  const pendingOutboxCount = useMemo(
    () =>
      outbox.filter(
        (m) => m.status === "queued_offline" || m.status === "failed"
      ).length,
    [outbox]
  );

  const reorderThreshold = stockData.shipLeadTimeWeeks + stockData.safetyWeeks;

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
            Screen 4 · Local Operational Overview
          </span>
          <h1 className="t-display-32" style={{ margin: 0 }}>
            Island Dashboard
          </h1>
          <p
            className="t-sans-14"
            style={{ color: "var(--text-muted)", margin: "0.35rem 0 0" }}
          >
            Offline counts from this device, rule-based clusters, and static ship-supply demo.
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={16} strokeWidth={1.5} />
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            <Download size={16} strokeWidth={1.5} />
            {exporting ? "Exporting…" : "Export JSON backup"}
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "1rem",
        }}
      >
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Logged encounters
          </span>
          <div className="t-mono-32" style={{ marginTop: "0.5rem" }}>
            {encounters.length}
          </div>
        </div>
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Broadcasts sent
          </span>
          <div
            className="t-mono-32"
            style={{
              marginTop: "0.5rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span>{broadcasts.length}</span>
            <Radio size={20} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
          </div>
        </div>
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            SMS Outbox
          </span>
          <div
            className="t-mono-32"
            style={{
              marginTop: "0.5rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span>{outbox.length}</span>
            {pendingOutboxCount > 0 && (
              <span className="chip chip-warn" style={{ fontSize: "0.75rem" }}>
                {pendingOutboxCount} queued
              </span>
            )}
          </div>
        </div>
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Active clusters
          </span>
          <div className="t-mono-32" style={{ marginTop: "0.5rem" }}>
            {clusters.length}
          </div>
        </div>
        <div className="card" style={{ padding: "1.25rem" }}>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Awaiting medical officer
          </span>
          <div className="t-mono-32" style={{ marginTop: "0.5rem" }}>
            {awaitingMedicalOfficer.length}
          </div>
        </div>
      </div>

      {/* Counts by Island & by Domain */}
      {loading ? (
        <div className="card t-sans-14" style={{ color: "var(--text-muted)" }}>
          Loading local records…
        </div>
      ) : encounters.length === 0 ? (
        <section className="card">
          <h2 className="t-display-20" style={{ margin: "0 0 0.5rem" }}>
            Encounters by Island &amp; Domain
          </h2>
          <p className="t-sans-14" style={{ margin: 0, color: "var(--text-muted)" }}>
            No encounters logged yet. Log encounters on the Intake screen to see island and
            domain counts update offline.
          </p>
        </section>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "1.25rem",
          }}
        >
          {/* By Island */}
          <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Activity size={18} strokeWidth={1.5} />
              <h2 className="t-display-20" style={{ margin: 0 }}>
                Encounters by Island
              </h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {countsByIsland.map((row) => (
                <div
                  key={row.island}
                  style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                    }}
                  >
                    <span className="t-sans-14">{row.label}</span>
                    <span className="t-mono-12uc">{row.count}</span>
                  </div>
                  <div
                    style={{
                      height: "8px",
                      borderRadius: "999px",
                      backgroundColor: "var(--background-button-secondary)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${(row.count / maxIslandCount) * 100}%`,
                        backgroundColor: "var(--text-default)",
                        borderRadius: "999px",
                        transition: "width 200ms var(--ease-default)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* By Domain */}
          <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Activity size={18} strokeWidth={1.5} />
              <h2 className="t-display-20" style={{ margin: 0 }}>
                Encounters by Domain
              </h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {countsByDomain.map((row) => (
                <div
                  key={row.domain}
                  style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                    }}
                  >
                    <span className="t-sans-14">{row.label}</span>
                    <span className="t-mono-12uc">{row.count}</span>
                  </div>
                  <div
                    style={{
                      height: "8px",
                      borderRadius: "999px",
                      backgroundColor: "var(--background-button-secondary)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${(row.count / maxDomainCount) * 100}%`,
                        backgroundColor: "var(--text-default)",
                        borderRadius: "999px",
                        transition: "width 200ms var(--ease-default)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Clusters & Stock + Ship Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "1.25rem",
          alignItems: "start",
        }}
      >
        {/* Clusters Panel */}
        <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <AlertTriangle size={18} strokeWidth={1.5} />
              <h2 className="t-display-20" style={{ margin: 0 }}>
                Clusters
              </h2>
            </div>
            <span className="chip">Rule-based · 7d window</span>
          </div>

          <p className="t-sans-12" style={{ margin: 0, color: "var(--text-muted)" }}>
            Flags 3+ health encounters in the same village within 7 days, or 2+ hazard
            encounters on the same island within 7 days.
          </p>

          {clusters.length === 0 ? (
            <div
              className="t-sans-14"
              style={{
                padding: "0.875rem 1rem",
                borderRadius: "var(--radius-xl)",
                backgroundColor: "var(--background)",
                border: "1px solid var(--divider)",
                color: "var(--text-muted)",
              }}
            >
              No clusters detected in the past 7 days.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {clusters.map((cluster) => (
                <div
                  key={cluster.id}
                  style={{
                    padding: "0.875rem 1rem",
                    borderRadius: "var(--radius-xl)",
                    backgroundColor:
                      cluster.kind === "hazard"
                        ? "var(--status-critical-bg)"
                        : "var(--status-warn-bg)",
                    border:
                      cluster.kind === "hazard"
                        ? "1px solid var(--status-critical-border)"
                        : "1px solid var(--status-warn-border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.25rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                    }}
                  >
                    <span className="t-display-14m">{cluster.title}</span>
                    <span
                      className={
                        cluster.kind === "hazard" ? "chip chip-critical" : "chip chip-warn"
                      }
                    >
                      {cluster.kind} · {cluster.count}
                    </span>
                  </div>
                  <span className="t-sans-12">{cluster.detail}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Stock + Ship Panel */}
        <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Ship size={18} strokeWidth={1.5} />
              <h2 className="t-display-20" style={{ margin: 0 }}>
                Stock + Ship Supply
              </h2>
            </div>
            <span className="chip">{ISLAND_LABELS[stockData.island]}</span>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              alignItems: "center",
            }}
          >
            <span className="chip">
              Ship lead: {stockData.shipLeadTimeWeeks} weeks
            </span>
            <span className="chip">Safety buffer: {stockData.safetyWeeks} week</span>
            <span className="chip">Static demo data</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
            {stockData.items.map((item) => {
              const shouldReorder = item.weeksLeft <= reorderThreshold;
              return (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    padding: "0.75rem 1rem",
                    borderRadius: "var(--radius-xl)",
                    backgroundColor: "var(--background)",
                    border: "1px solid var(--divider)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                    <Package size={16} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
                    <div>
                      <div className="t-display-14m">{item.name}</div>
                      <div className="t-sans-12" style={{ color: "var(--text-muted)" }}>
                        {item.weeksLeft} weeks left · Ship lead {stockData.shipLeadTimeWeeks}{" "}
                        weeks
                      </div>
                    </div>
                  </div>
                  <span className={shouldReorder ? "chip chip-warn" : "chip chip-low"}>
                    {shouldReorder ? "REORDER" : "OK"}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className="t-sans-12"
            style={{
              padding: "0.625rem 0.875rem",
              borderRadius: "var(--radius-lg)",
              backgroundColor: "var(--background)",
              border: "1px solid var(--divider)",
            }}
          >
            <strong>Rule:</strong> Reorder when stock weeks ≤ ship lead time + safety weeks.
          </div>
          {stockData.note && (
            <p className="t-sans-12" style={{ margin: 0, color: "var(--text-muted)" }}>
              {stockData.note}
            </p>
          )}
        </section>
      </div>

      {/* Awaiting Medical Officer List */}
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Stethoscope size={18} strokeWidth={1.5} />
            <h2 className="t-display-20" style={{ margin: 0 }}>
              Awaiting Medical Officer
            </h2>
          </div>
          <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
            Read-only review queue · {awaitingMedicalOfficer.length}
          </span>
        </div>

        {awaitingMedicalOfficer.length === 0 ? (
          <p className="t-sans-14" style={{ margin: 0, color: "var(--text-muted)" }}>
            No encounters are currently awaiting medical officer review.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {awaitingMedicalOfficer.map((enc) => (
              <div
                key={enc.id}
                style={{
                  padding: "0.875rem 1rem",
                  borderRadius: "var(--radius-xl)",
                  backgroundColor: "var(--background)",
                  border: "1px solid var(--divider)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <UrgencyBadge
                      urgency={enc.card.urgency}
                      evacuationFlag={enc.card.evacuation_flag}
                    />
                    <span className="chip">
                      {ISLAND_LABELS[enc.island]}
                      {enc.village ? ` · ${enc.village}` : ""}
                    </span>
                    <span className="chip">{DOMAIN_LABELS[enc.card.domain]}</span>
                    {enc.card.needs_review && (
                      <span className="chip chip-pending">Needs review</span>
                    )}
                  </div>
                  <span className="chip">{enc.status}</span>
                </div>

                <p className="t-sans-14" style={{ margin: 0 }}>
                  {truncateExcerpt(enc.input.utterance)}
                </p>

                <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                  Logged {new Date(enc.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Vonage Store-and-Forward SMS Outbox Section */}
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Send size={18} strokeWidth={1.5} />
            <h2 className="t-display-20" style={{ margin: 0 }}>
              Vonage SMS Outbox
            </h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              {pendingOutboxCount > 0
                ? `${pendingOutboxCount} pending / ${outbox.length} total`
                : `${outbox.length} messages`}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleFlushOutbox()}
              disabled={isFlushing || pendingOutboxCount === 0}
            >
              <RefreshCw size={14} strokeWidth={1.5} />
              {isFlushing ? "Flushing…" : "Flush Outbox"}
            </button>
          </div>
        </div>

        {flushStatus && (
          <div className="callout callout-low" role="status">
            <div className="row-wrap">
              <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="t-sans-14">{flushStatus}</span>
            </div>
          </div>
        )}

        {outbox.length === 0 ? (
          <p className="t-sans-14" style={{ margin: 0, color: "var(--text-muted)" }}>
            No SMS messages queued or dispatched yet.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {outbox.map((msg) => (
              <div
                key={msg.id}
                style={{
                  padding: "0.875rem 1rem",
                  borderRadius: "var(--radius-xl)",
                  backgroundColor: "var(--background)",
                  border: "1px solid var(--divider)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <span
                      className={`chip ${
                        msg.status === "sent"
                          ? "chip-low"
                          : msg.status === "queued_offline"
                          ? "chip-warn"
                          : "chip-critical"
                      }`}
                    >
                      {msg.status === "sent"
                        ? "SENT"
                        : msg.status === "queued_offline"
                        ? "QUEUED OFFLINE"
                        : "FAILED"}
                    </span>
                    <span className="chip">{msg.kind.toUpperCase()}</span>
                    {msg.mode && (
                      <span className="chip chip-neutral">{msg.mode.toUpperCase()}</span>
                    )}
                    <span className="t-mono-12uc" style={{ fontWeight: 600 }}>
                      To: {msg.to}
                    </span>
                  </div>
                  <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                    {new Date(msg.createdAt).toLocaleString()}
                  </span>
                </div>

                <p
                  className="t-mono-12"
                  style={{
                    margin: 0,
                    whiteSpace: "pre-wrap",
                    backgroundColor: "var(--surface)",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "var(--radius-md)",
                  }}
                >
                  {truncateExcerpt(msg.text, 240)}
                </p>

                {msg.error && (
                  <span className="t-sans-12" style={{ color: "var(--color-critical)" }}>
                    Error: {msg.error}
                  </span>
                )}
                {msg.messageId && (
                  <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                    Vonage Message ID: {msg.messageId}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default DashboardPage;
