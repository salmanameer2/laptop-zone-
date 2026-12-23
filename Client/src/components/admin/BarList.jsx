/**
 * Horizontal bar list for simple admin charts (no chart library).
 * data: [{ label, value, hint?, colorClass? }]
 */
export default function BarList({ data = [], valueFormatter = (v) => v }) {
  const max = Math.max(...data.map((item) => Number(item.value) || 0), 1);

  return (
    <ul className="space-y-3.5">
      {data.map((item) => {
        const value = Number(item.value) || 0;
        const width = Math.max((value / max) * 100, value > 0 ? 4 : 0);
        return (
          <li key={item.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[12px] font-semibold text-ink-700">
                {item.label}
              </span>
              <span className="shrink-0 text-[11.5px] font-extrabold text-ink">
                {valueFormatter(value)}
                {item.hint && (
                  <span className="ml-1.5 font-medium text-ink-400">
                    {item.hint}
                  </span>
                )}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface">
              <div
                className={`h-full rounded-full ${
                  item.colorClass || "bg-linear-to-r from-brand to-violet"
                }`}
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
