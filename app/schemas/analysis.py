from typing import Any, Literal
from pydantic import BaseModel, Field


class DiseaseItem(BaseModel):
    """Detected disease details returned by the vision analysis service."""

    name: str
    confidence: float
    description: str | None = None


class TreatmentItem(BaseModel):
    """Recommended treatment step returned by the vision analysis service."""

    treatment_name: str
    treatment_type: str
    instructions: str
    urgency: str


# Keep legacy history items readable while tightening generation.
class GeneratedDisease(DiseaseItem, extra="forbid", str_strip_whitespace=True, str_min_length=1):
    confidence: float = Field(strict=True, ge=0, le=1, allow_inf_nan=False)
    description: str


class GeneratedTreatment(TreatmentItem, extra="forbid", str_strip_whitespace=True, str_min_length=1):
    treatment_type: Literal["organic", "chemical", "preventive"]
    urgency: Literal["immediate", "within_week", "seasonal"]


Severity = Literal["healthy", "mild", "moderate", "severe", "critical"]


class AnalysisResult(BaseModel, extra="forbid", str_strip_whitespace=True, str_min_length=1):
    crop_detected: str
    severity: Severity
    diseases: list[GeneratedDisease]
    treatments: list[GeneratedTreatment]
    overall_health: str
    additional_notes: str


class ProviderAssessment(AnalysisResult):
    """Only the internal provider response can abstain."""
    crop_detected: str | None
    severity: Severity | None


class AnalysisSummary(BaseModel):
    """Summary representation of a stored analysis for history listings."""

    id: str
    filename: str
    image_url: str
    content_type: str
    crop_detected: str
    severity: str
    predicted_disease: str | None = None
    confidence: float | None = None
    overall_health: str | None = None
    diseases_count: int = 0
    treatments_count: int = 0
    batch_id: str | None = None
    created_at: str


class AnalysesStatsSummary(BaseModel):
    """Aggregate statistics computed directly from stored analysis records."""

    total_analyses: int
    healthy_count: int
    diseased_count: int
    average_confidence: float | None = None
    severity_counts: dict[str, int] = Field(default_factory=dict)


class AnalysesListResponse(BaseModel):
    """Paginated response returned by GET /analyses."""

    items: list[AnalysisSummary]
    total: int
    limit: int
    offset: int
    has_more: bool
    summary: AnalysesStatsSummary


class AnalysisDetail(BaseModel):
    """Full analysis record returned by GET /analyses/{analysis_id}."""

    id: str
    filename: str
    stored_filename: str
    image_url: str
    content_type: str
    crop_detected: str
    severity: str
    predicted_disease: str | None = None
    confidence: float | None = None
    overall_health: str | None = None
    additional_notes: str | None = None
    diseases: list[DiseaseItem] = Field(default_factory=list)
    treatments: list[TreatmentItem] = Field(default_factory=list)
    result: dict[str, Any]
    batch_id: str | None = None
    created_at: str
