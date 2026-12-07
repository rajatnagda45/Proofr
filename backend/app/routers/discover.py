"""
Discover router — returns ranked founder list with match scores.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app.models.startup import Founder, Startup
from app.models.profile import Profile
from app.services.matcher import compute_match_score

router = APIRouter()


def _founder_to_response(founder: Founder, score: int, reasons: list[str]) -> dict:
    startup = founder.startup
    return {
        "founder_id": founder.id,
        "founder_name": founder.name,
        "founder_role": founder.role,
        "founder_email": founder.email,
        "founder_email_status": founder.email_status,
        "founder_linkedin": founder.linkedin_url,
        "founder_background": founder.background_summary,
        "founder_previous_companies": founder.previous_companies,
        "founder_education": founder.education_background,
        "founder_interests": founder.interests,
        "startup_id": startup.id if startup else None,
        "startup_name": startup.name if startup else None,
        "startup_website": startup.website if startup else None,
        "startup_description": startup.description if startup else None,
        "startup_industry": startup.industry if startup else None,
        "startup_hq_city": startup.hq_city if startup else None,
        "startup_stage": startup.stage if startup else None,
        "startup_tech_stack": startup.tech_stack if startup else [],
        "startup_founded_year": startup.founded_year if startup else None,
        "startup_employee_count": startup.employee_count_range if startup else None,
        "match_score": score,
        "match_reasons": reasons,
    }


@router.get("/discover/founders")
def discover_founders(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    search: str = Query("", description="Search in founder name, startup name, or description"),
    industry: str = Query("", description="Filter by industry (partial match)"),
    stage: str = Query("", description="Filter by funding stage (partial match)"),
    db: Session = Depends(get_db),
):
    """
    Return ranked founders list.
    If a profile exists, scores are computed against that profile.
    Otherwise returns a default ordering by startup stage/size.
    """
    # Fetch the most recent profile for scoring
    profile = db.query(Profile).order_by(Profile.updated_at.desc()).first()

    # Build base query with startup join
    query = db.query(Founder).join(Startup)

    # Apply search filter
    if search.strip():
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Founder.name.ilike(s),
                Startup.name.ilike(s),
                Startup.description.ilike(s),
                Startup.industry.ilike(s),
                Founder.background_summary.ilike(s),
            )
        )

    # Apply industry filter
    if industry.strip():
        query = query.filter(Startup.industry.ilike(f"%{industry.strip()}%"))

    # Apply stage filter
    if stage.strip():
        query = query.filter(Startup.stage.ilike(f"%{stage.strip()}%"))

    founders = query.all()

    if not founders:
        return {
            "total": 0,
            "limit": limit,
            "offset": offset,
            "results": [],
            "has_profile": profile is not None,
        }

    # Score each founder
    results = []
    for founder in founders:
        startup = founder.startup
        if not startup:
            continue

        if profile:
            score, reasons = compute_match_score(
                profile_skills=profile.skills or [],
                profile_experience=profile.experience or [],
                profile_interests=profile.interests or [],
                founder_interests=founder.interests or [],
                founder_background=founder.background_summary or "",
                startup_industry=startup.industry or "",
                startup_tech=startup.tech_stack or [],
                startup_description=startup.description or "",
            )
        else:
            # Default score when no profile — use a consistent deterministic value
            score = 50
            reasons = [f"No profile yet — create a profile to see your match score with {startup.name}"]

        results.append(_founder_to_response(founder, score, reasons))

    # Sort by score descending
    results.sort(key=lambda x: x["match_score"], reverse=True)

    total = len(results)
    paginated = results[offset: offset + limit]

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "results": paginated,
        "has_profile": profile is not None,
    }


@router.get("/founders/{founder_id}")
def get_founder(founder_id: int, db: Session = Depends(get_db)):
    """Return a single founder's full profile detail."""
    founder = db.query(Founder).filter(Founder.id == founder_id).first()
    if not founder:
        raise HTTPException(status_code=404, detail=f"Founder {founder_id} not found.")

    startup = founder.startup
    profile = db.query(Profile).order_by(Profile.updated_at.desc()).first()

    if profile and startup:
        score, reasons = compute_match_score(
            profile_skills=profile.skills or [],
            profile_experience=profile.experience or [],
            profile_interests=profile.interests or [],
            founder_interests=founder.interests or [],
            founder_background=founder.background_summary or "",
            startup_industry=startup.industry or "",
            startup_tech=startup.tech_stack or [],
            startup_description=startup.description or "",
        )
    else:
        score = 50
        reasons = ["Create a profile to see your match score"]

    return _founder_to_response(founder, score, reasons)
