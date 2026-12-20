import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  History,
  ScanLine,
  Search,
} from "lucide-react";
import { fetchAnalyses } from "../services/api";
import { formatTimestamp } from "../utils/formatters";
import AnalysisImage from "../components/AnalysisImage";
import ConfidenceBar from "../components/ConfidenceBar";
import SeverityBadge from "../components/SeverityBadge";
import { EmptyState, ErrorAlert, LoadingState } from "../components/StatusStates";

const PAGE_SIZE = 10;
const SEVERITY_FILTERS = [
  { value: "", label: "All" },
  { value: "healthy", label: "Healthy" },
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
  { value: "critical", label: "Critical" },
];

export default function HistoryPage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [sort, setSort] = useState("newest");
  const [offset, setOffset] = useState(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setOffset(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchAnalyses({
        limit: PAGE_SIZE,
        offset,
        search: debouncedSearch,
        severity,
        sort,
      });
      setData(response);
    } catch (err) {
      setError(err.message || "Failed to retrieve analysis history.");
    } finally {
      setLoading(false);
    }
  }, [offset, debouncedSearch, severity, sort]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Diagnostic Archive
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review past crop disease screenings, filter by severity, or inspect full reports.
          </p>
        </div>

        <Link
          to="/analyse"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
        >
          <ScanLine className="h-4 w-4" />
          New Analysis
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by crop name, predicted disease, or filename..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-hidden"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setSort((prev) => (prev === "newest" ? "oldest" : "newest"));
              setOffset(0);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-emerald-700" />
            {sort === "newest" ? "Newest first" : "Oldest first"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SEVERITY_FILTERS.map((filter) => {
            const active = severity === filter.value;
            return (
              <button
                key={filter.value || "all"}
                type="button"
                onClick={() => {
                  setSeverity(filter.value);
                  setOffset(0);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <ErrorAlert
          title="Unable to load history"
          message={error}
          onRetry={loadHistory}
        />
      )}

      {loading ? (
        <LoadingState
          title="Loading analysis records..."
          subtitle="Retrieving crop diagnosis history from the API."
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title={
            debouncedSearch || severity
              ? "No matching analyses found"
              : "No analyses recorded yet"
          }
          description={
            debouncedSearch || severity
              ? "Try adjusting your search query or severity filter."
              : "Perform a single or batch crop analysis to see records appear here."
          }
          action={
            debouncedSearch || severity ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                  setSeverity("");
                  setOffset(0);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset filters
              </button>
            ) : (
              <Link
                to="/analyse"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <ScanLine className="h-4 w-4" />
                Start First Analysis
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-xs">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Specimen</th>
                  <th className="px-5 py-3.5">Crop</th>
                  <th className="px-5 py-3.5">Predicted Disease</th>
                  <th className="px-5 py-3.5">Severity</th>
                  <th className="px-5 py-3.5">Confidence</th>
                  <th className="px-5 py-3.5">Analyzed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => navigate(`/analyses/${item.id}`)}
                    className="cursor-pointer transition hover:bg-emerald-50/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <AnalysisImage
                          imageUrl={item.image_url}
                          alt={item.crop_detected}
                          className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                        <div className="min-w-0 max-w-[180px]">
                          <p className="truncate font-medium text-slate-900">
                            {item.filename}
                          </p>
                          <p className="truncate font-mono text-[11px] text-slate-400">
                            {item.id.slice(0, 10)}…
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {item.crop_detected}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {item.predicted_disease ||
                        (item.severity?.toLowerCase() === "healthy"
                          ? "No disease detected"
                          : "—")}
                    </td>
                    <td className="px-5 py-3.5">
                      <SeverityBadge severity={item.severity} size="sm" />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="w-28">
                        {item.confidence !== null && item.confidence !== undefined ? (
                          <ConfidenceBar confidence={item.confidence} compact />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {formatTimestamp(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/analyses/${item.id}`}
                className="flex items-start gap-3.5 p-4 transition hover:bg-emerald-50/40"
              >
                <AnalysisImage
                  imageUrl={item.image_url}
                  alt={item.crop_detected}
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {item.crop_detected}
                    </p>
                    <SeverityBadge severity={item.severity} size="sm" />
                  </div>
                  <p className="truncate text-xs text-slate-600">
                    {item.predicted_disease ||
                      (item.severity?.toLowerCase() === "healthy"
                        ? "No disease detected"
                        : item.filename)}
                  </p>
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="w-28">
                      {item.confidence !== null && item.confidence !== undefined ? (
                        <ConfidenceBar confidence={item.confidence} compact />
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatTimestamp(item.created_at)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 text-xs text-slate-600">
            <span>
              Showing <strong className="text-slate-900">{offset + 1}</strong>–
              <strong className="text-slate-900">
                {Math.min(offset + items.length, total)}
              </strong>{" "}
              of <strong className="text-slate-900">{total}</strong> analyses
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <span className="px-2 font-medium text-slate-500">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={!data?.has_more}
                onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
