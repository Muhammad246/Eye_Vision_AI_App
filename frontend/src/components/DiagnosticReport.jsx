import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Leaf,
  Sprout,
  Stethoscope,
} from "lucide-react";
import SeverityBadge from "./SeverityBadge";
import ConfidenceBar from "./ConfidenceBar";
import {
  formatUrgencyLabel,
  getTreatmentTypeClass,
  getUrgencyClass,
} from "../utils/formatters";

export default function DiagnosticReport({ result }) {
  if (!result) return null;

  const diseases = Array.isArray(result.diseases) ? result.diseases : [];
  const treatments = Array.isArray(result.treatments) ? result.treatments : [];
  const isHealthy = (result.severity || "").toLowerCase() === "healthy";

  return (
    <div className="space-y-6">
      <p className="rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
        This preliminary AI assessment can be inaccurate and cannot replace laboratory diagnosis.
        Confidence is a model estimate, not a calibrated probability. Consult a qualified agricultural
        specialist for serious or uncertain findings. Follow locally approved labels for chemical treatments.
      </p>
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                isHealthy
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Crop Identified
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-slate-900 sm:text-2xl">
                {result.crop_detected || "Unknown Crop"}
              </h2>
            </div>
          </div>
          <SeverityBadge severity={result.severity} />
        </div>

        {result.overall_health && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-sm text-slate-700">
            {isHealthy ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Activity className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <p className="leading-relaxed">{result.overall_health}</p>
          </div>
        )}
      </div>

      {/* Detected Diseases */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-emerald-700" />
            <h3 className="text-base font-bold text-slate-900">
              Pathology &amp; Disease Findings
            </h3>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {diseases.length} {diseases.length === 1 ? "finding" : "findings"}
          </span>
        </div>

        {diseases.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 text-sm text-emerald-900">
            <Leaf className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>No crop diseases were detected in this specimen.</span>
          </div>
        ) : (
          <div className="space-y-3.5">
            {diseases.map((disease, index) => (
              <div
                key={`${disease.name}-${index}`}
                className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 transition hover:border-emerald-300/70"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <h4 className="font-semibold text-slate-900">{disease.name}</h4>
                  </div>
                </div>
                <div className="mt-3">
                  <ConfidenceBar confidence={disease.confidence} />
                </div>
                {disease.description && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {disease.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recommended Treatments */}
      {treatments.length > 0 && (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-emerald-700" />
              <h3 className="text-base font-bold text-slate-900">
                Recommended Treatment Plan
              </h3>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              {treatments.length} {treatments.length === 1 ? "action" : "actions"}
            </span>
          </div>

          <div className="space-y-3.5">
            {treatments.map((treatment, index) => (
              <div
                key={`${treatment.treatment_name}-${index}`}
                className="rounded-xl border border-slate-200/80 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-semibold text-slate-900">
                    {treatment.treatment_name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    {treatment.treatment_type && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getTreatmentTypeClass(
                          treatment.treatment_type
                        )}`}
                      >
                        {treatment.treatment_type}
                      </span>
                    )}
                    {treatment.urgency && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getUrgencyClass(
                          treatment.urgency
                        )}`}
                      >
                        {formatUrgencyLabel(treatment.urgency)}
                      </span>
                    )}
                  </div>
                </div>
                {treatment.instructions && (
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {treatment.instructions}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Additional Notes */}
      {result.additional_notes && (
        <div className="rounded-2xl border border-emerald-900/10 bg-emerald-950/[0.02] p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Agronomist Notes
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {result.additional_notes}
          </p>
        </div>
      )}
    </div>
  );
}
