/**
 * Two-column technical specifications table.
 * Accepts either a pre-built list of `entries` ({ group, label, value }) or a
 * plain `specifications` object. Grouped entries render readable section
 * headers (Processor, Memory, Storage, Display, Graphics, OS, Connectivity,
 * Battery, Other). Renders nothing when there are no specs.
 */
function normalizeRows(entries, specifications) {
  if (Array.isArray(entries)) {
    return entries
      .filter((entry) => entry && entry.label && entry.value)
      .map((entry) => ({
        group: entry.group || "",
        label: entry.label,
        value: entry.value,
      }));
  }
  return Object.entries(specifications || {})
    .filter(([, value]) => typeof value === "string" && value.trim())
    .map(([label, value]) => ({ group: "", label, value }));
}

export default function SpecsTable({ entries, specifications = {} }) {
  const rows = normalizeRows(entries, specifications);

  if (rows.length === 0) return null;

  const grouped = rows.some((row) => row.group);
  const groups = [];
  rows.forEach((row) => {
    const group = row.group || "Specifications";
    const existing = groups.find((item) => item.group === group);
    if (existing) existing.rows.push(row);
    else groups.push({ group, rows: [row] });
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[300px] border-collapse text-left">
        <caption className="sr-only">Technical specifications</caption>
        <tbody className="divide-y divide-line">
          {grouped
            ? groups.map((section) => (
                <FragmentGroup key={section.group} section={section} />
              ))
            : groups.flatMap((section) =>
                section.rows.map((row, index) => (
                  <tr key={`${row.label}-${index}`} className="align-top">
                    <th
                      scope="row"
                      className="w-[36%] bg-surface/70 px-4 py-3 text-[11.5px] font-bold leading-snug text-ink-600 sm:px-5"
                    >
                      {row.label}
                    </th>
                    <td className="break-words px-4 py-3 text-[12.5px] font-semibold leading-snug text-ink sm:px-5">
                      {row.value}
                    </td>
                  </tr>
                )),
              )}
        </tbody>
      </table>
    </div>
  );
}

function FragmentGroup({ section }) {
  return (
    <>
      <tr className="bg-brand-light/60">
        <th
          scope="colgroup"
          colSpan={2}
          className="px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand sm:px-5"
        >
          {section.group}
        </th>
      </tr>
      {section.rows.map((row, index) => (
        <tr key={`${row.label}-${index}`} className="align-top">
          <th
            scope="row"
            className="w-[36%] bg-surface/50 px-4 py-3 text-[11.5px] font-bold leading-snug text-ink-600 sm:px-5"
          >
            {row.label}
          </th>
          <td className="break-words px-4 py-3 text-[12.5px] font-semibold leading-snug text-ink sm:px-5">
            {row.value}
          </td>
        </tr>
      ))}
    </>
  );
}
