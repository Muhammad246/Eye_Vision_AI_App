export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"];
const hosted = import.meta.env.VITE_API_BASE_URL === "same-origin";
export const MAX_IMAGE_SIZE_MB = hosted ? 5 : 15;
export const MAX_BATCH_IMAGES = hosted ? 3 : 5;
export const MAX_BATCH_MB = hosted ? 15 : 50;
export const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;

export function validateImageFile(file) {
  if (!file || !file.size) {
    return { valid: false, message: "No file selected." };
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      message: `${file.name}: Only JPEG and PNG images are supported.`,
    };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      message: `${file.name}: File size exceeds the ${MAX_IMAGE_SIZE_MB} MB limit.`,
    };
  }
  return { valid: true, message: "" };
}

export function formatFileSize(bytes) {
  if (typeof bytes !== "number" || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatConfidence(confidence) {
  if (confidence === null || confidence === undefined || Number.isNaN(Number(confidence))) {
    return "—";
  }
  const value = Number(confidence);
  const percent = value <= 1 ? value * 100 : value;
  return `${Math.round(percent)}%`;
}

export function getConfidencePercent(confidence) {
  if (confidence === null || confidence === undefined || Number.isNaN(Number(confidence))) {
    return 0;
  }
  const value = Number(confidence);
  const percent = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(percent)));
}

export function formatTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatTimestamp(isoString);
}

export function getSeverityMeta(severity) {
  const key = (severity || "").toLowerCase().trim();
  const map = {
    healthy: {
      label: "Healthy",
      badgeClass: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
      dotClass: "bg-emerald-500",
      barClass: "bg-emerald-500",
    },
    mild: {
      label: "Mild",
      badgeClass: "bg-lime-50 text-lime-800 ring-lime-600/25",
      dotClass: "bg-lime-500",
      barClass: "bg-lime-500",
    },
    moderate: {
      label: "Moderate",
      badgeClass: "bg-amber-50 text-amber-800 ring-amber-600/25",
      dotClass: "bg-amber-500",
      barClass: "bg-amber-500",
    },
    severe: {
      label: "Severe",
      badgeClass: "bg-orange-50 text-orange-800 ring-orange-600/25",
      dotClass: "bg-orange-500",
      barClass: "bg-orange-500",
    },
    critical: {
      label: "Critical",
      badgeClass: "bg-rose-50 text-rose-800 ring-rose-600/25",
      dotClass: "bg-rose-500",
      barClass: "bg-rose-500",
    },
  };
  return (
    map[key] || {
      label: severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : "Unknown",
      badgeClass: "bg-slate-100 text-slate-700 ring-slate-500/20",
      dotClass: "bg-slate-400",
      barClass: "bg-slate-400",
    }
  );
}

export function getTreatmentTypeClass(treatmentType) {
  const key = (treatmentType || "").toLowerCase();
  if (key === "organic") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (key === "chemical") return "bg-sky-50 text-sky-700 border-sky-200";
  if (key === "preventive") return "bg-teal-50 text-teal-700 border-teal-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
}

export function getUrgencyClass(urgency) {
  const key = (urgency || "").toLowerCase();
  if (key === "immediate") return "bg-rose-50 text-rose-700 border-rose-200";
  if (key === "within_week") return "bg-amber-50 text-amber-700 border-amber-200";
  if (key === "seasonal") return "bg-slate-100 text-slate-700 border-slate-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

export function formatUrgencyLabel(urgency) {
  if (!urgency) return "Standard";
  return urgency.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
