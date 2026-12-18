import { SUBJECTS, AF_SUBJECTS } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';

export interface SubjectGridProps {
  selected: SubjectId | '';
  onSelect: (id: SubjectId) => void;
  /** Fehlende Fächer bleiben anklickbar (grau + Hinweis), damit der Aufrufer erklären kann, warum sie nicht passen. */
  possible?: Set<SubjectId>;
  excluded?: Set<SubjectId>;
  compact?: boolean;
}

const AF_DOT: Record<string, string> = {
  I: 'bg-violet-500',
  II: 'bg-amber-500',
  III: 'bg-emerald-500',
  'Weitere Fächer': 'bg-rose-500',
};

const AF_LABEL: Record<string, string> = {
  I: 'AF I',
  II: 'AF II',
  III: 'AF III',
  'Weitere Fächer': 'Weitere Fächer',
};

export default function SubjectGrid({ selected, onSelect, possible, excluded, compact }: SubjectGridProps) {
  return (
    <div className="space-y-5">
      {Object.entries(AF_SUBJECTS).map(([af, subjects]) => (
        <section key={af} aria-label={AF_LABEL[af]}>
          <div className="mb-2 flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${AF_DOT[af]}`} aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{AF_LABEL[af]}</span>
          </div>
          <div className={`grid gap-2 ${compact ? 'grid-cols-2 min-[480px]:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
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
                  className={[
                    'flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-[15px] font-semibold leading-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1',
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : isExcluded
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                        : isImpossible
                          ? 'border-slate-200 bg-slate-50 text-slate-400 active:scale-[0.98]'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 active:scale-[0.98]',
                  ].join(' ')}
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{SUBJECTS[id].name}</span>
                  {isSelected && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                  {isImpossible && !isExcluded && (
                    <span className="shrink-0 text-xs text-amber-600" aria-hidden="true">!</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
