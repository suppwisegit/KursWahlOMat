import { SUBJECTS, AF_SUBJECTS } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';

interface Props {
  selected: SubjectId | '';
  onSelect: (id: SubjectId) => void;
  /** Fächer, die mit der bisherigen Wahl noch zu einer Emmy-Zeile führen können. Leer = alles möglich. */
  possible?: Set<SubjectId>;
  /** Bereits anderswo gewählte Fächer (nicht wählbar). */
  excluded?: Set<SubjectId>;
  compact?: boolean;
}

const AF_STYLES: Record<string, { dot: string; label: string }> = {
  I: { dot: 'bg-violet-500', label: 'AF I · sprachlich-literarisch-künstlerisch' },
  II: { dot: 'bg-amber-500', label: 'AF II · gesellschaftswissenschaftlich' },
  III: { dot: 'bg-emerald-500', label: 'AF III · mathematisch-naturwissenschaftlich' },
  'Weitere Fächer': { dot: 'bg-rose-500', label: 'Weitere Fächer' },
};

export default function SubjectGrid({ selected, onSelect, possible, excluded, compact }: Props) {
  return (
    <div className="min-w-0 max-w-full space-y-3">
      {Object.entries(AF_SUBJECTS).map(([af, subjects]) => (
        <div key={af} className="min-w-0">
          <div className="mb-1.5 flex min-w-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span className={`h-2 w-2 shrink-0 rounded-full ${AF_STYLES[af].dot}`} />
            <span className="min-w-0 flex-1 break-words leading-tight">{AF_STYLES[af].label}</span>
          </div>
          <div className={`grid min-w-0 gap-2 ${compact ? 'grid-cols-2 min-[480px]:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
            {subjects.map((id) => {
              const isSelected = selected === id;
              const isExcluded = excluded?.has(id) && !isSelected;
              const isImpossible = possible !== undefined && possible.size > 0 && !possible.has(id) && !isSelected;
              const disabled = isExcluded || isImpossible;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(id)}
                  title={isImpossible ? 'Passt nicht zu deiner bisherigen Wahl (Emmy-Tabelle)' : isExcluded ? 'Bereits anderswo gewählt' : SUBJECTS[id].name}
                  className={[
                    'flex min-h-[48px] min-w-0 max-w-full items-center justify-center break-words rounded-xl border px-1.5 py-2 text-center text-[13px] font-semibold leading-tight transition-all [overflow-wrap:anywhere] sm:px-2',
                    isSelected
                      ? 'border-blue-700 bg-blue-700 text-white shadow-md shadow-blue-200 active:scale-[0.97]'
                      : disabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                        : 'border-slate-200 bg-white text-slate-800 shadow-sm hover:border-blue-400 hover:bg-blue-50 active:scale-[0.97]',
                  ].join(' ')}
                >
                  {SUBJECTS[id].name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
