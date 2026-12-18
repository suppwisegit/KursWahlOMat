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

const AF_STYLES: Record<string, { dot: string; label: string }> = {
  I: { dot: 'bg-violet-500', label: 'AF I · sprachlich-literarisch-künstlerisch' },
  II: { dot: 'bg-amber-500', label: 'AF II · gesellschaftswissenschaftlich' },
  III: { dot: 'bg-emerald-500', label: 'AF III · mathematisch-naturwissenschaftlich' },
  'Weitere Fächer': { dot: 'bg-rose-500', label: 'Weitere Fächer' },
};

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-amber-500"
      aria-hidden="true"
    >
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

export default function SubjectGrid({ selected, onSelect, possible, excluded, compact }: SubjectGridProps) {
  return (
    <div className="min-w-0 max-w-full space-y-5">
      {Object.entries(AF_SUBJECTS).map(([af, subjects]) => {
        const style = AF_STYLES[af] ?? AF_STYLES['Weitere Fächer'];
        return (
          <section key={af} aria-label={style.label} className="min-w-0">
            <div className="mb-2.5 flex min-w-0 items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-slate-900/5 ${style.dot}`} aria-hidden="true" />
              <h3 className="min-w-0 text-[11px] font-bold uppercase leading-tight tracking-[0.12em] text-slate-500">
                {style.label}
              </h3>
              <span className="h-px min-w-2 flex-1 bg-slate-200/80" aria-hidden="true" />
            </div>
            <div
              className={`grid min-w-0 gap-2 ${compact ? 'grid-cols-2 min-[480px]:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}
            >
              {subjects.map((id) => {
                const name = SUBJECTS[id].name;
                const isSelected = selected === id;
                const isExcluded = Boolean(excluded?.has(id) && !isSelected);
                const isImpossible =
                  !isSelected && !isExcluded && possible !== undefined && possible.size > 0 && !possible.has(id);
                const ariaLabel = isSelected
                  ? `${name}, ausgewählt`
                  : isExcluded
                    ? `${name}, bereits anderswo gewählt`
                    : isImpossible
                      ? `${name}, passt nicht zur bisherigen Wahl – trotzdem auswählbar`
                      : name;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isExcluded}
                    aria-pressed={isSelected}
                    aria-label={ariaLabel}
                    onClick={() => onSelect(id)}
                    title={
                      isImpossible
                        ? 'Passt nicht zu deiner bisherigen Wahl (Emmy-Tabelle) – du kannst es trotzdem antippen'
                        : isExcluded
                          ? 'Bereits anderswo gewählt'
                          : name
                    }
                    className={[
                      'flex min-h-[52px] min-w-0 max-w-full items-center justify-center gap-1.5 break-words rounded-2xl border px-3 py-2.5 text-center text-[13px] font-semibold leading-tight transition-all duration-150 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:text-sm',
                      isSelected
                        ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/25 enabled:active:scale-[0.97]'
                        : isExcluded
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300 shadow-none'
                          : isImpossible
                            ? 'cursor-pointer border-dashed border-slate-300 bg-slate-50 text-slate-400 shadow-none hover:border-amber-300 hover:bg-amber-50 hover:text-slate-600 enabled:active:scale-[0.97]'
                            : 'border-slate-200 bg-white text-slate-800 shadow-sm shadow-slate-200/60 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 enabled:active:scale-[0.97]',
                    ].join(' ')}
                  >
                    {isSelected ? <CheckIcon /> : null}
                    <span className="min-w-0">{name}</span>
                    {isImpossible ? <WarningIcon /> : null}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
