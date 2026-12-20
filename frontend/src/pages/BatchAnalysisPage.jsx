import { MAX_IMAGE_SIZE_MB, MAX_BATCH_IMAGES, MAX_BATCH_MB } from "../utils/formatters";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Layers,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { analyseBatchImages } from "../services/api";
import {
  formatConfidence,
  formatFileSize,
  validateImageFile,
} from "../utils/formatters";
import ProcessingNotice from "../components/ProcessingNotice";
import DiagnosticReport from "../components/DiagnosticReport";
import SeverityBadge from "../components/SeverityBadge";
import { ErrorAlert } from "../components/StatusStates";

export default function BatchAnalysisPage() {
  const [queue, setQueue] = useState([]); // [{ id, file, previewUrl }]
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationWarnings, setValidationWarnings] = useState([]);
  const [error, setError] = useState("");
  const [batchResponse, setBatchResponse] = useState(null);
  const [expandedIndex, setExpandedIndex] = useState(0);
  const fileInputRef = useRef(null);
  const queueRef = useRef(queue);
  queueRef.current = queue;

  useEffect(() => {
    return () => {
      queueRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (submitting || incoming.length === 0) return;
    if (queue.length + incoming.length > MAX_BATCH_IMAGES) return setError(`Choose up to ${MAX_BATCH_IMAGES} images per batch.`);
    const bytes = [...queue.map(item => item.file), ...incoming].reduce((sum, file) => sum + file.size, 0);
    if (bytes > MAX_BATCH_MB * 1024 * 1024) return setError(`Choose up to ${MAX_BATCH_MB} MB per batch.`);

    const warnings = [];
    const accepted = [];

    incoming.forEach((file) => {
      const check = validateImageFile(file);
      if (!check.valid) {
        warnings.push(check.message);
      } else {
        accepted.push({
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
    });

    setValidationWarnings(warnings);
    setError("");
    if (accepted.length > 0) {
      setQueue((prev) => [...prev, ...accepted]);
      setBatchResponse(null);
    }
  };

  const removeFromQueue = (id) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearQueue = () => {
    queue.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setQueue([]);
    setValidationWarnings([]);
    setError("");
    setBatchResponse(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const pending = useRef(false);
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (queue.length === 0 || pending.current) return;
    pending.current = true;

    setSubmitting(true);
    setError("");
    setValidationWarnings([]);
    try {
      const files = queue.map((item) => item.file);
      const response = await analyseBatchImages(files);
      setBatchResponse(response);
      setExpandedIndex(0);
    } catch (err) {
      setError(err.message || "Batch analysis failed.");
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  const results = batchResponse?.results || [];
  const healthyBatchCount = results.filter(
    (item) => (item.result?.severity || "").toLowerCase() === "healthy"
  ).length;
  const diseasedBatchCount = results.length - healthyBatchCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Multi-Specimen Processing
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Batch Crop Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Queue multiple field photos to run disease detection across an entire sample set.
          </p>
        </div>
        <Link
          to="/analyse"
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-emerald-700 hover:text-emerald-800"
        >
          Switch to Single Analysis →
        </Link>
      </div>

      <ProcessingNotice />
      {error && <ErrorAlert title="Batch processing error" message={error} />}

      {validationWarnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-semibold">Some files were skipped:</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
            {validationWarnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Upload Dropzone & Queue */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => !submitting && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !submitting) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70"
              : "border-emerald-900/20 bg-emerald-50/20 hover:border-emerald-600/50 hover:bg-emerald-50/40"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-900">
            Drag &amp; drop multiple crop images here
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Up to {MAX_BATCH_IMAGES} JPEG or PNG images, {MAX_IMAGE_SIZE_MB} MB each and {MAX_BATCH_MB} MB total
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-emerald-800 shadow-xs ring-1 ring-emerald-900/10">
            <ImagePlus className="h-4 w-4" />
            Add Images to Queue
          </span>
        </div>

        {queue.length > 0 && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-slate-900">
                Upload Queue ({queue.length}{" "}
                {queue.length === 1 ? "image" : "images"})
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={clearQueue}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear queue
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-28 w-full object-cover"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => removeFromQueue(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute right-1.5 top-1.5 rounded-full bg-slate-950/70 p-1 text-white transition hover:bg-rose-600 disabled:opacity-40"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {item.file.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatFileSize(item.file.size)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing {queue.length}{" "}
                    {queue.length === 1 ? "image" : "images"}...
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4" />
                    Analyze Batch ({queue.length})
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Batch Results */}
      {batchResponse && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-950">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span>
                {batchResponse.message} ({results.length} processed)
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="rounded-full bg-white px-3 py-1 text-emerald-700 ring-1 ring-emerald-200">
                Healthy: {healthyBatchCount}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-amber-700 ring-1 ring-amber-200">
                Diseased: {diseasedBatchCount}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {results.map((item, idx) => {
              const isExpanded = expandedIndex === idx;
              const topDisease = item.result?.diseases?.[0];
              return (
                <div
                  key={`${item.analysis_id || item.filename}-${idx}`}
                  className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-bold text-emerald-800">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {item.result?.crop_detected || "Unknown Crop"}
                          </h3>
                          <SeverityBadge severity={item.result?.severity} size="sm" />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.filename}
                          {topDisease
                            ? ` • ${topDisease.name} (${formatConfidence(
                                topDisease.confidence
                              )})`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {item.analysis_id && (
                        <Link
                          to={`/analyses/${item.analysis_id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                        >
                          Details
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIndex(isExpanded ? -1 : idx)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                      >
                        {isExpanded ? (
                          <>
                            Hide <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Inspect <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/60 p-4 sm:p-6">
                      <DiagnosticReport result={item.result} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
