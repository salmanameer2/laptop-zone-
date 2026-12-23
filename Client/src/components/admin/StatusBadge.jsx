import AdminBadge from "./AdminBadge";

// kind -> value -> [label, tone, dot]
const CONFIG = {
  product: {
    active: ["Active", "emerald", true],
    draft: ["Draft", "amber", true],
    archived: ["Archived", "slate", true],
    // Legacy key kept as a safe fallback for any old references.
    inactive: ["Inactive", "slate", true],
  },
  category: {
    active: ["Active", "emerald", true],
    inactive: ["Inactive", "slate", true],
  },
  inquiry: {
    new: ["New", "blue", true],
    in_progress: ["In Progress", "amber", true],
    resolved: ["Resolved", "emerald", true],
  },
  type: {
    product: ["Product", "blue", false],
    wholesale: ["Wholesale", "violet", false],
    general: ["General", "slate", false],
  },
  stock: {
    in: ["In stock", "emerald", true],
    low: ["Low stock", "amber", true],
    out: ["Out of stock", "rose", true],
  },
  read: {
    unread: ["Unread", "blue", true],
    read: ["Read", "slate", false],
  },
};

const FALLBACKS = {
  product: "draft",
  category: "inactive",
  inquiry: "new",
  type: "general",
  stock: "out",
  read: "read",
};

/** Maps domain values (status, inquiry type, stock level) to badge styling. */
export default function StatusBadge({ kind, value, className = "" }) {
  const entry = CONFIG[kind]?.[value] || CONFIG[kind]?.[FALLBACKS[kind]] || [
    String(value ?? "—"),
    "slate",
    false,
  ];

  return (
    <AdminBadge tone={entry[1]} dot={entry[2]} className={className}>
      {entry[0]}
    </AdminBadge>
  );
}
