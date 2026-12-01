const Bone = ({ className }: { className?: string }) => (
  <div className={`animate-pulse rounded-md bg-slate-200 ${className ?? ""}`} />
);

// Main 2, Operations 6, Administration 5, System 2. Sidebar passes the real counts, so this is only a fallback.
const DEFAULT_SECTION_SIZES = [2, 6, 5, 2];

// Label widths vary a little so the placeholder does not look like a grid.
const LABEL_WIDTHS = ["w-6", "w-9", "w-11", "w-7"];

/**
 * Placeholder for the lg+ icon rail. It mirrors Sidebar's rail markup (same widths, paddings and
 * section spacing) so nothing shifts when the real rail replaces it.
 */
export default function SidebarSkeletonLoader({ sectionSizes = DEFAULT_SECTION_SIZES }: { sectionSizes?: number[] }) {
  return (
    <aside
      aria-hidden
      className="fixed inset-y-0 left-0 z-50 hidden w-[68px] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-sm animate-fadeIn lg:flex"
    >
      {/* Logo */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-100 px-3">
        <Bone className="h-10 w-10 shrink-0 rounded-full" />
      </div>

      {/* Nav: one label row plus its items per section, as SectionLabel and NavItem lay them out */}
      <nav className="min-h-0 flex-1 overflow-hidden px-2 py-2">
        <ul className="flex flex-col gap-1 [@media(max-height:680px)]:gap-0.5">
          {sectionSizes.map((size, s) => (
            <li key={s} className="contents">
              <div
                className={`relative flex items-end px-2 pb-1 ${
                  s === 0 ? "h-6" : "h-8 [@media(max-height:760px)]:h-6 [@media(max-height:640px)]:h-4"
                }`}
              >
                {s === 0 ? (
                  <Bone className={`h-2 rounded-sm ${LABEL_WIDTHS[s % LABEL_WIDTHS.length]}`} />
                ) : (
                  <span className="absolute bottom-2.5 left-1.5 h-px w-7 bg-slate-200" />
                )}
              </div>
              {Array.from({ length: size }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-1.5 py-1.5 [@media(max-height:760px)]:py-1">
                  <Bone className="h-7 w-7 shrink-0" />
                </div>
              ))}
            </li>
          ))}
        </ul>
      </nav>

      {/* Sign out */}
      <footer className="shrink-0 border-t border-slate-100 px-2 py-1.5">
        <div className="flex items-center gap-3 px-1.5 py-1.5">
          <Bone className="h-7 w-7 shrink-0 bg-red-50" />
        </div>
      </footer>
    </aside>
  );
}
