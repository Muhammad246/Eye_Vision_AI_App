import { formatConfidence, getConfidencePercent } from "../utils/formatters";

export default function ConfidenceBar({ confidence, showLabel = true, compact = false }) {
  const percent = getConfidencePercent(confidence);
  const formatted = formatConfidence(confidence);

  let barColor = "bg-emerald-600";
  if (percent < 50) barColor = "bg-amber-500";
  else if (percent < 75) barColor = "bg-teal-600";

  return (
    <div className={compact ? "flex items-center gap-2" : "space-y-1.5"}>
      {showLabel && !compact && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-500">Confidence</span>
          <span className="font-semibold tabular-nums text-slate-900">{formatted}</span>
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${compact ? "h-1.5 min-w-[56px]" : "h-2"}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {showLabel && compact && (
        <span className="text-xs font-semibold tabular-nums text-slate-700">{formatted}</span>
      )}
    </div>
  );
}
