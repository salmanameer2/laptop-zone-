/**
 * Lightweight SVG donut chart with a legend (no chart library).
 * data: [{ label, value, color }] where color is any CSS colour value.
 */
export default function DonutChart({
  data = [],
  size = 136,
  thickness = 19,
  centerLabel = "Total",
}) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = data.length > 1 ? 2.5 : 0;

  const lengths = data.map((item) => {
    const value = Number(item.value) || 0;
    const length = total > 0 ? (value / total) * circumference : 0;
    return {
      ...item,
      dash: Math.max(length - gap, 0),
      length,
    };
  });

  const segments = lengths.map((item, index) => ({
    ...item,
    offset: lengths
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.length, 0),
  }));

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`Donut chart: ${data
          .map((item) => `${item.label} ${item.value}`)
          .join(", ")}`}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EEF2F8"
            strokeWidth={thickness}
          />
          <g
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            strokeLinecap="round"
          >
            {segments.map((segment) => (
              <circle
                key={segment.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
                strokeDashoffset={-segment.offset}
              />
            ))}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[24px] font-extrabold leading-none tracking-[-0.03em] text-ink">
            {total}
          </span>
          <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-400">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2.5">
        {data.map((item) => {
          const value = Number(item.value) || 0;
          const percent = total > 0 ? Math.round((value / total) * 100) : 0;
          return (
            <li key={item.label} className="flex items-center gap-2.5 text-[12px]">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 whitespace-nowrap font-semibold text-ink-700">
                {item.label}
              </span>
              <span className="shrink-0 font-extrabold text-ink">{value}</span>
              <span className="w-9 shrink-0 text-right text-[11px] font-medium text-ink-400">
                {percent}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
