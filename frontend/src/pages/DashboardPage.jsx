import { MAX_IMAGE_SIZE_MB } from "../utils/formatters";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Microscope,
  ScanLine,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { fetchAnalyses } from "../services/api";
import {
  formatConfidence,
  formatRelativeTime,
  getSeverityMeta,
} from "../utils/formatters";
import AnalysisImage from "../components/AnalysisImage";
import ConfidenceBar from "../components/ConfidenceBar";
import SeverityBadge from "../components/SeverityBadge";
import { EmptyState, ErrorAlert, LoadingState } from "../components/StatusStates";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchAnalyses({ limit: 6, offset: 0, sort: "newest" });
      setData(response);
    } catch (err) {
      setError(err.message || "Failed to load dashboard overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary || {
    total_analyses: 0,
    healthy_count: 0,
    diseased_count: 0,
    average_confidence: null,
    severity_counts: {},
  };
  const recentAnalyses = data?.items || [];
  const severityEntries = Object.entries(summary.severity_counts || {});
  const healthyRatio =
    summary.total_analyses > 0
      ? Math.round((summary.healthy_count / summary.total_analyses) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#123524] via-[#184a32] to-[#1f6343] p-6 text-white shadow-sm sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100 ring-1 ring-white/15">
              <Sprout className="h-3.5 w-3.5" />
              Precision Agronomy Intelligence
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Crop Health &amp; Disease Diagnostics
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-emerald-100/85 sm:text-base">
              Upload field leaf photography for rapid AI disease identification,
              severity grading, and actionable organic or chemical treatment plans.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/analyse"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-950 shadow-sm transition hover:bg-emerald-50"
            >
              <ScanLine className="h-4 w-4 text-emerald-700" />
              Start New Analysis
            </Link>
            <Link
              to="/batch"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-950/40 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-emerald-950/60"
            >
              <Layers className="h-4 w-4" />
              Batch Upload
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <ErrorAlert
          title="Could not connect to Eye Vision API"
          message={error}
          onRetry={loadDashboard}
        />
      )}

      {loading ? (
        <LoadingState
          title="Loading crop surveillance metrics..."
          subtitle="Fetching analysis history and diagnostic summaries from the database."
        />
      ) : (
        <>
          {/* KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Analyses
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Microscope className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-slate-900">
                {summary.total_analyses}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Recorded leaf inspections
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Healthy Crops
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-emerald-700">
                {summary.healthy_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.total_analyses > 0
                  ? `${healthyRatio}% of inspected crops`
                  : "No inspections yet"}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Diseased Detections
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-amber-700">
                {summary.diseased_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Mild to critical severity findings
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Avg. Confidence
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-slate-900">
                {summary.average_confidence !== null
                  ? formatConfidence(summary.average_confidence)
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Mean top-disease score
              </p>
            </div>
          </section>

          {/* Main Grid: Recent Analyses + Severity Distribution */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Recent Analyses */}
            <div className="lg:col-span-2">
              <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Recent Analysis Activity
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest crop leaf inspections sorted newest first
                    </p>
                  </div>
                  {recentAnalyses.length > 0 && (
                    <Link
                      to="/history"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      View all
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {recentAnalyses.length === 0 ? (
                  <EmptyState
                    icon={ScanLine}
                    title="No crop analyses yet"
                    description="Upload your first leaf or crop photo to generate a disease assessment and populate your surveillance dashboard."
                    action={
                      <Link
                        to="/analyse"
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                      >
                        <ScanLine className="h-4 w-4" />
                        Analyze First Image
                      </Link>
                    }
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentAnalyses.map((item) => (
                      <Link
                        key={item.id}
                        to={`/analyses/${item.id}`}
                        className="group flex flex-col gap-3 py-3.5 transition hover:bg-emerald-50/40 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:px-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <AnalysisImage
                            imageUrl={item.image_url}
                            alt={item.crop_detected}
                            className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/80 object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-800">
                                {item.crop_detected}
                              </p>
                              <SeverityBadge severity={item.severity} size="sm" />
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {item.predicted_disease ||
                                (item.severity?.toLowerCase() === "healthy"
                                  ? "No disease detected"
                                  : item.filename)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="w-28">
                            {item.confidence !== null && item.confidence !== undefined ? (
                              <ConfidenceBar confidence={item.confidence} compact />
                            ) : (
                              <span className="text-xs text-slate-400">No score</span>
                            )}
                          </div>
                          <span className="shrink-0 text-xs text-slate-400">
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Severity Breakdown */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-base font-bold text-slate-900">
                    Severity Breakdown
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Distribution across recorded inspections
                </p>

                {severityEntries.length === 0 ? (
                  <p className="mt-6 text-sm text-slate-500">
                    Severity metrics will appear once analyses are recorded.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3.5">
                    {severityEntries.map(([severityKey, count]) => {
                      const meta = getSeverityMeta(severityKey);
                      const pct =
                        summary.total_analyses > 0
                          ? Math.round((count / summary.total_analyses) * 100)
                          : 0;
                      return (
                        <div key={severityKey} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">
                              {meta.label}
                            </span>
                            <span className="tabular-nums text-slate-500">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${meta.barClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-900/10 bg-emerald-950/[0.03] p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Capture Tips for Best Accuracy
                </h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                  <li>• Photograph affected leaves in even natural daylight.</li>
                  <li>• Keep lesions or discoloration sharply focused in frame.</li>
                  <li>• Supported formats: JPEG and PNG up to {MAX_IMAGE_SIZE_MB} MB per image.</li>
                </ul>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
