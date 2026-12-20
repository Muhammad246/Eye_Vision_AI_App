import { getSeverityMeta } from "../utils/formatters";

export default function SeverityBadge({ severity, size = "md" }) {
  const meta = getSeverityMeta(severity);
  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-xs gap-1.5"
      : "px-2.5 py-1 text-xs font-semibold gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ring-1 ring-inset ${meta.badgeClass} ${sizeClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}
