import { MAX_IMAGE_SIZE_MB } from "../utils/formatters";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { analyseSingleImage } from "../services/api";
import { formatFileSize, validateImageFile } from "../utils/formatters";
import ProcessingNotice from "../components/ProcessingNotice";
import DiagnosticReport from "../components/DiagnosticReport";
import { ErrorAlert } from "../components/StatusStates";

export default function SingleAnalysisPage() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [analysisResponse, setAnalysisResponse] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (file) => {
    if (submitting) return;
    setError("");
    const check = validateImageFile(file);
    if (!check.valid) {
      setError(check.message);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAnalysisResponse(null);
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl("");
    setError("");
    setAnalysisResponse(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) handleSelectFile(file);
  };

  const pending = useRef(false);
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedFile || pending.current) return;
    pending.current = true;

    setSubmitting(true);
    setError("");
    try {
      const response = await analyseSingleImage(selectedFile);
      setAnalysisResponse(response);
    } catch (err) {
      setError(err.message || "Failed to analyze crop image.");
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Single Specimen Diagnosis
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Analyze Crop Image
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload a leaf or plant photo to detect diseases, severity level, and treatment steps.
          </p>
        </div>
        <Link
          to="/batch"
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-emerald-700 hover:text-emerald-800"
        >
          Switch to Batch Analysis →
        </Link>
      </div>

      <ProcessingNotice />
      {error && <ErrorAlert title="Analysis failed" message={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload & Preview Column */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs sm:p-6">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectFile(file);
              }}
            />

            {!selectedFile ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
                  isDragging
                    ? "border-emerald-500 bg-emerald-50/70"
                    : "border-emerald-900/20 bg-emerald-50/20 hover:border-emerald-600/50 hover:bg-emerald-50/40"
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100/80 text-emerald-700">
                  <UploadCloud className="h-7 w-7" />
                </div>
                <p className="mt-4 text-sm font-bold text-slate-900">
                  Drop your crop image here, or browse
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports JPEG and PNG up to {MAX_IMAGE_SIZE_MB} MB
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-emerald-800 shadow-xs ring-1 ring-emerald-900/10">
                  <ImagePlus className="h-4 w-4" />
                  Select Image
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950/5">
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="max-h-80 w-full object-contain bg-slate-900/5"
                  />
                  {submitting && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-950/55 text-white backdrop-blur-[2px]">
                      <div className="animate-scan-line absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent" />
                      <Loader2 className="h-8 w-8 animate-spin text-emerald-300" />
                      <p className="mt-3 text-sm font-semibold">
                        Scanning leaf pathology...
                      </p>
                      <p className="mt-1 text-xs text-emerald-200">
                        Running AI Vision diagnosis
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">
                      {selectedFile.name}
                    </p>
                    <p className="text-slate-500">
                      {formatFileSize(selectedFile.size)} • {selectedFile.type}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleClear}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing Specimen...
                    </>
                  ) : (
                    <>
                      <ScanLine className="h-4 w-4" />
                      Run Disease Detection
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Results Column */}
        <div className="lg:col-span-7">
          {submitting ? (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-emerald-900/10 bg-white p-8 text-center shadow-xs">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Sparkles className="h-7 w-7 animate-pulse" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Evaluating Crop Specimen
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                Identifying crop species, lesion patterns, confidence scores, and
                recommended interventions...
              </p>
            </div>
          ) : analysisResponse ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>{analysisResponse.message || "Analysis completed."}</span>
                </div>
                {analysisResponse.analysis_id && (
                  <Link
                    to={`/analyses/${analysisResponse.analysis_id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
                  >
                    View Saved Record
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <DiagnosticReport result={analysisResponse.result} />
            </div>
          ) : (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-900/15 bg-white/70 p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <ScanLine className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Diagnostic Report Ready Here
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                Select a crop or leaf image on the left and run disease detection
                to view the AI pathology assessment and treatment plan.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
