import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  FileImage,
  Hash,
  Layers,
  ScanLine,
} from "lucide-react";
import { fetchAnalysisById } from "../services/api";
import { formatConfidence, formatTimestamp } from "../utils/formatters";
import AnalysisImage from "../components/AnalysisImage";
import DiagnosticReport from "../components/DiagnosticReport";
import { EmptyState, ErrorAlert, LoadingState } from "../components/StatusStates";

export default function AnalysisDetailPage() {
  const { analysisId } = useParams();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotFound(false);
    try {
      const data = await fetchAnalysisById(analysisId);
      setAnalysis(data);
    } catch (err) {
      if (err.status === 404) {
        setNotFound(true);
      } else {
        setError(err.message || "Failed to load analysis record.");
      }
    } finally {
      setLoading(false);
    }
  }, [analysisId]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Analysis History
        </Link>

        <Link
          to="/analyse"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
        >
          <ScanLine className="h-3.5 w-3.5" />
          New Analysis
        </Link>
      </div>

      {loading ? (
        <LoadingState
          title="Loading diagnostic record..."
          subtitle="Retrieving full crop pathology details."
        />
      ) : notFound ? (
        <EmptyState
          icon={FileImage}
          title="Analysis Record Not Found"
          description={`No crop disease analysis exists with ID "${analysisId}". It may have been removed or the URL may be incorrect.`}
          action={
            <Link
              to="/history"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Return to History
            </Link>
          }
        />
      ) : error ? (
        <ErrorAlert
          title="Could not load analysis details"
          message={error}
          onRetry={loadAnalysis}
        />
      ) : analysis ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Specimen Image & Metadata */}
          <div className="space-y-4 lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-xs sm:p-5">
              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-900/5">
                <AnalysisImage
                  imageUrl={analysis.image_url}
                  alt={analysis.crop_detected}
                  className="max-h-96 w-full object-contain"
                />
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <FileImage className="h-3.5 w-3.5" />
                    Original File
                  </span>
                  <span className="text-right font-semibold text-slate-800 break-all">
                    {analysis.filename}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    Analyzed At
                  </span>
                  <span className="text-right font-semibold text-slate-800">
                    {formatTimestamp(analysis.created_at)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <Hash className="h-3.5 w-3.5" />
                    Analysis ID
                  </span>
                  <span className="text-right font-mono text-[11px] text-slate-700 break-all">
                    {analysis.id}
                  </span>
                </div>

                {analysis.batch_id && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                      <Layers className="h-3.5 w-3.5" />
                      Batch ID
                    </span>
                    <span className="text-right font-mono text-[11px] text-slate-700 break-all">
                      {analysis.batch_id}
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium text-slate-500">
                    Top Prediction
                  </span>
                  <span className="text-right font-semibold text-slate-800">
                    {analysis.predicted_disease
                      ? `${analysis.predicted_disease} (${formatConfidence(
                          analysis.confidence
                        )})`
                      : "No disease detected"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Full Diagnostic Report */}
          <div className="lg:col-span-7">
            <DiagnosticReport
              result={{
                crop_detected: analysis.crop_detected,
                severity: analysis.severity,
                diseases: analysis.diseases,
                treatments: analysis.treatments,
                overall_health: analysis.overall_health,
                additional_notes: analysis.additional_notes,
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
