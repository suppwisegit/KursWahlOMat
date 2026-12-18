import { SUBJECTS, AF_SUBJECTS } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';

export interface SubjectGridProps {
  selected: SubjectId | '';
  onSelect: (id: SubjectId) => void;
  /** Fächer, die mit der bisherigen Wahl noch zu einer Emmy-Zeile führen können. Leer = alles möglich.
   *  Fehlende Fächer bleiben anklickbar (gestrichelt + Warnhinweis), damit der Aufrufer erklären kann, warum sie nicht passen. */
  possible?: Set<SubjectId>;
  /** Bereits anderswo gewählte Fächer (nicht wählbar, deaktiviert). */
  excluded?: Set<SubjectId>;
  compact?: boolean;
}

const AF_STYLES: Record<string, { dot: string; bar: string; label: string }> = {
  I: { dot: 'bg-violet-500', bar: 'bg-violet-500', label: 'AF I · sprachlich-literarisch-künstlerisch' },
  II: { dot: 'bg-amber-500', bar: 'bg-amber-500', label: 'AF II · gesellschaftswissenschaftlich' },
  III: { dot: 'bg-emerald-500', bar: 'bg-emerald-500', label: 'AF III · mathematisch-naturwissenschaftlich' },
  'Weitere Fächer': { dot: 'bg-rose-500', bar: 'bg-rose-500', label: 'Weitere Fächer' },
};

function CheckBadge() {
  return (
    <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-white" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
  );
}

function WarningBadge() {
  return (
    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white shadow ring-2 ring-white" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
        <path d="M12 8v5M12 16.5v.5" />
      </svg>
    </span>
  );
}

export default function SubjectGrid({ selected, onSelect, possible, excluded, compact }: SubjectGridProps) {
  return (
    <div className="space-y-5">
      {Object.entries(AF_SUBJECTS).map(([af, subjects]) => (
        <section key={af} aria-label={AF_STYLES[af].label}>
          <div className="mb-2 flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${AF_STYLES[af].dot}`} />
            <span className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{AF_STYLES[af].label}</span>
            <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
          </div>
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-2 min-[480px]:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
            {subjects.map((id) => {
              const isSelected = selected === id;
              const isExcluded = excluded?.has(id) && !isSelected;
              const isImpossible = possible !== undefined && possible.size > 0 && !possible.has(id) && !isSelected;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={isExcluded}
                  aria-pressed={isSelected}
                  aria-label={`${SUBJECTS[id].name}${isSelected ? ', ausgewählt' : ''}${isImpossible ? ', passt aktuell nicht zur Wahl' : ''}`}
                  onClick={() => onSelect(id)}
                  title={isImpossible ? 'Passt nicht zu deiner bisherigen Wahl (Emmy-Tabelle) – antippen für Erklärung' : SUBJECTS[id].name}
                  className={[
                    'relative flex min-h-[64px] items-center gap-2.5 rounded-[1.15rem] border-2 py-3 pl-4 pr-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40',
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-lift'
                      : isExcluded
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-300'
                        : isImpossible
                          ? 'border-dashed border-amber-300 bg-amber-50/60 text-slate-400 hover:border-amber-400 hover:text-slate-600 active:scale-[0.97]'
                          : 'border-slate-200 bg-white text-slate-900 shadow-sm hover:-translate-y-px hover:border-slate-900 hover:shadow-md active:scale-[0.97]',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-3 left-0 w-1.5 rounded-r-full ${isSelected ? 'bg-white/70' : AF_STYLES[af].bar} ${isExcluded ? 'opacity-30' : ''}`}
                  />
                  <span className="min-w-0 flex-1 pl-1.5 text-[15px] font-bold leading-tight [overflow-wrap:anywhere]">
                    {SUBJECTS[id].name}
                  </span>
                  {isSelected && <CheckBadge />}
                  {isImpossible && !isExcluded && <WarningBadge />}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
