import { Link } from "react-router";
import {
  ArrowLeftRight,
  ChevronRight,
  FileText,
  GraduationCap,
  Leaf,
  Megaphone,
  Plus,
  Search,
  type LucideIcon,
} from "lucide-react";
import { USE_CASES, lastUseCase, type UseCase, type UseCaseId } from "../lib/usecases";

const ICONS: Partial<Record<UseCaseId, LucideIcon>> = {
  report: Plus,
  translate: ArrowLeftRight,
  alert: Megaphone,
  notice: FileText,
  words: Search,
  learn: GraduationCap,
  practice: Leaf,
};

/** Home grid order: the most urgent tasks first. */
const HOME_ORDER: UseCaseId[] = ["report", "translate", "alert", "notice", "words", "learn", "practice", "market"];

const MARKET_THUMB = "/images/marketplace/pandanus-mat.jpg";

function CardIcon({ task }: { task: UseCase }) {
  if (task.tone === "photo") {
    return <img className="home-card-icon" src={MARKET_THUMB} alt="" />;
  }
  const Icon = ICONS[task.id];
  return (
    <span className="home-card-icon" aria-hidden="true">
      {Icon ? <Icon size={22} strokeWidth={1.6} /> : null}
    </span>
  );
}

export function HomePage() {
  const last = lastUseCase();
  const everyday = HOME_ORDER.map((id) => USE_CASES.find((u) => u.id === id)).filter(
    (u): u is UseCase => Boolean(u)
  );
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

      <nav className="home-cards" aria-label="Tasks">
        {everyday.map((u) => (
          <Link
            key={u.id}
            to={u.path}
            className={`home-card home-card--${u.tone}`}
            data-task={u.id}
          >
            <CardIcon task={u} />
            <span className="home-card-text">
              <span className="home-card-title">{u.cardTitle}</span>
              <span className="home-card-line">{u.cardLine}</span>
            </span>
            {last?.id === u.id && <span className="home-card-last">Last used</span>}
          </Link>
        ))}
      </nav>

      <section className="stack-sm" aria-label="For staff">
        <span className="home-staff-label">For medical officers and reviewers</span>
        <nav className="home-staff" aria-label="Staff tasks">
          {staff.map((u) => (
            <Link key={u.id} to={u.path} className="home-staff-link" data-task={u.id}>
              <span>
                {u.cardTitle} <span className="home-staff-line">· {u.cardLine}</span>
              </span>
              <ChevronRight size={18} strokeWidth={1.6} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>

    </div>
  );
}
