/**
 * Shared admin table building blocks.
 * TableWrap handles the card surface and horizontal scrolling on small screens.
 */
export function TableWrap({
  children,
  minWidthClass = "min-w-[900px]",
  className = "",
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)] ${className}`}
    >
      <div className="overflow-x-auto">
        <table
          className={`w-full border-collapse text-left ${minWidthClass}`}
        >
          {children}
        </table>
      </div>
    </div>
  );
}

export function Th({ children, className = "" }) {
  return (
    <th
      scope="col"
      className={`whitespace-nowrap border-b border-line bg-[#FAFBFD] px-3 py-3 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink-400 first:pl-4 last:pr-4 ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "" }) {
  return (
    <td
      className={`border-b border-line/70 px-3 py-3.5 align-middle text-[12.5px] font-medium text-ink-700 first:pl-4 last:pr-4 ${className}`}
    >
      {children}
    </td>
  );
}

// Tip: add `[&_tr:last-child_td]:border-b-0` to <tbody> so the final row has
// no stray bottom border.
