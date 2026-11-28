import { Link } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  Megaphone,
  Store,
  type LucideIcon,
} from "lucide-react";
import { USE_CASES, lastUseCase, type UseCaseId } from "../lib/usecases";

const ICONS: Record<UseCaseId, LucideIcon> = {
  report: ClipboardList,
  notice: FileText,
  alert: Megaphone,
  practice: Leaf,
  words: BookOpen,
  learn: GraduationCap,
  market: Store,
  overview: LayoutDashboard,
  "model-check": BarChart3,
};

export function HomePage() {
  const last = lastUseCase();
  const everyday = USE_CASES.filter((u) => u.group === "everyday");
  const staff = USE_CASES.filter((u) => u.group === "staff");

  return (
    <div className="home-layout stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="t-display-32 page-title">What do you need to do?</h1>
          <p className="t-sans-14 page-subtitle">
            Pick one task. The app shows only that task until you switch.
          </p>
        </div>
      </div>

      <nav className="task-grid" aria-label="Tasks">
        {everyday.map((u) => {
          const Icon = ICONS[u.id];
          return (
            <Link key={u.id} to={u.path} className="task-card">
              <span className="task-card-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <span className="task-card-text">
                <span className="task-card-title">{u.action}</span>
                <span className="task-card-blurb">{u.blurb}</span>
                {last?.id === u.id && <span className="task-card-last">Last used</span>}
              </span>
              <ChevronRight size={20} strokeWidth={1.6} aria-hidden="true" />
            </Link>
          );
        })}
      </nav>

      <section className="stack-sm" aria-label="For staff">
        <span className="field-label">For medical officers and reviewers</span>
        <nav className="task-list-compact" aria-label="Staff tasks">
          {staff.map((u) => {
            const Icon = ICONS[u.id];
            return (
              <Link key={u.id} to={u.path} className="task-row">
                <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                <span className="task-row-text">
                  <span className="task-row-title">{u.action}</span>
                  <span className="task-card-blurb">{u.blurb}</span>
                </span>
                <ChevronRight size={18} strokeWidth={1.6} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
      </section>
    </div>
  );
}
