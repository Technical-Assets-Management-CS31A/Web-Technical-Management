import { useMemo, useState } from "react";
import { Lock, Search } from "lucide-react";
import type { UserRole } from "../@types/types";
import { GETTING_STARTED_ID, MANUAL_PAGES, ROLE_LABEL, type ManualPage } from "../constants/manualContent";

// Settings → Guide: the instruction manual for each signed-in page, for admins and tech staff.

const pageMatches = (page: ManualPage, q: string) =>
  !q ||
  [page.title, page.summary, ...page.sections.flatMap((s) => [s.heading, ...s.steps]), ...(page.tips ?? [])]
    .some((text) => text.toLowerCase().includes(q));

function TopicBody({ page, role }: { page: ManualPage; role: UserRole | "" }) {
  return (
    <article className="space-y-6">
      <header>
        <h3 className="text-lg font-semibold text-slate-900">{page.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{page.summary}</p>
      </header>

      {page.sections.map((section) => {
        const allowed = !section.roles || (role !== "" && section.roles.includes(role));
        return (
          <section key={section.heading}>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-slate-900">{section.heading}</h4>
              {section.roles && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    allowed ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-700"
                  }`}
                  title={allowed ? undefined : "Your role cannot do this. Ask someone with this role."}
                >
                  {!allowed && <Lock className="h-3 w-3" />}
                  For {section.roles.map((r) => ROLE_LABEL[r]).join(", ")}
                </span>
              )}
            </div>
            <ol className={`mt-2 space-y-2 ${allowed ? "" : "opacity-70"}`}>
              {section.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700 tabular-nums">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      {page.tips && page.tips.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Good to know</h4>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
            {page.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function UserGuide({ role }: { role: UserRole | "" }) {
  const [selectedId, setSelectedId] = useState(GETTING_STARTED_ID);
  const [search, setSearch] = useState("");

  const q = search.trim().toLowerCase();
  const topics = useMemo(() => MANUAL_PAGES.filter((p) => pageMatches(p, q)), [q]);
  const selected = MANUAL_PAGES.find((p) => p.id === selectedId) ?? MANUAL_PAGES[0];

  return (
    <div className="grid overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Guide topics" className="border-b border-slate-200 bg-slate-50/60 p-3 md:border-b-0 md:border-r">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search the guide…"
            aria-label="Search the guide"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
        </div>

        {/* A dropdown on phones, a list from md up */}
        <select
          value={selected.id}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="Guide topic"
          className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 md:hidden"
        >
          {(topics.length ? topics : [selected]).map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>

        {topics.length === 0 ? (
          <p className="hidden px-3 py-6 text-center text-sm text-slate-500 md:block">No topics match.</p>
        ) : (
          <ul className="mt-2 hidden space-y-0.5 md:block">
            {topics.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  aria-current={p.id === selected.id ? "page" : undefined}
                  className={`w-full truncate rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    p.id === selected.id ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {p.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="min-w-0 px-5 py-5 sm:px-7 sm:py-6">
        <TopicBody page={selected} role={role} />
      </div>
    </div>
  );
}
