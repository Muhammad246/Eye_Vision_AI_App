from app.routes.auth import CurrentUser
from typing import Literal
from fastapi import APIRouter, HTTPException, Query

from app.schemas.analysis import AnalysesListResponse, AnalysisDetail
from app.services.database import get_analysis_by_id, list_analyses

router = APIRouter(
    prefix="/analyses",
    tags=["Analyses"],
)


@router.get("", response_model=AnalysesListResponse)
def get_analyses(
    user: CurrentUser,
    limit: int = Query(default=20, ge=1, le=100, description="Maximum number of analyses to return"),
    offset: int = Query(default=0, ge=0, description="Number of analyses to skip"),
    search: str | None = Query(default=None, max_length=120, description="Search by crop, disease, or filename"),
    severity: str | None = Query(default=None, max_length=32, description="Filter by severity level"),
    sort: Literal["newest", "oldest"] = Query(default="newest", description="Sort order by analysis timestamp"),
):
    """Retrieve previously performed crop disease analyses with pagination and filtering."""
    return list_analyses(
        user_id=user["id"],
        limit=limit,
        offset=offset,
        search=search,
        severity=severity,
        sort=sort,
    )


@router.get("/{analysis_id}", response_model=AnalysisDetail)
def get_analysis(analysis_id: str, user: CurrentUser):
    """Retrieve complete diagnostic details for a specific crop disease analysis."""
    analysis = get_analysis_by_id(analysis_id, user["id"])
    if analysis is None:
        raise HTTPException(
            status_code=404,
            detail=f"Analysis with ID '{analysis_id}' was not found.",
        )
    return analysis
