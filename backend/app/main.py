from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import create_all_tables, get_db
from app.routers import profile, discover, email_studio, outreach
from app.config import settings

app = FastAPI(title="Proofr Cold Email Platform", version="1.0.0")

_cors_origins = list({
    "http://localhost:3000",
    "http://localhost:3001",
    settings.frontend_url,
})
# Allow any Vercel preview/prod URL for the frontend
_cors_origins_regex = r"https://.*\.vercel\.app"

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=_cors_origins_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    create_all_tables()


app.include_router(profile.router, prefix="/api")
app.include_router(discover.router, prefix="/api")
app.include_router(email_studio.router, prefix="/api")
app.include_router(outreach.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


@app.get("/api/dashboard/stats")
def dashboard_stats():
    """Return aggregate stats for the dashboard."""
    db: Session = next(get_db())
    try:
        from app.models.profile import Profile
        from app.models.startup import Startup, Founder
        from app.models.outreach import EmailDraft, OutreachRecord

        profile_count = db.query(func.count(Profile.id)).scalar() or 0
        startup_count = db.query(func.count(Startup.id)).scalar() or 0
        founder_count = db.query(func.count(Founder.id)).scalar() or 0
        draft_count = db.query(func.count(EmailDraft.id)).scalar() or 0
        outreach_count = db.query(func.count(OutreachRecord.id)).scalar() or 0

        # Outreach by status
        status_counts_raw = (
            db.query(OutreachRecord.status, func.count(OutreachRecord.id))
            .group_by(OutreachRecord.status)
            .all()
        )
        outreach_by_status = {status: count for status, count in status_counts_raw}

        # Draft status breakdown
        draft_status_raw = (
            db.query(EmailDraft.status, func.count(EmailDraft.id))
            .group_by(EmailDraft.status)
            .all()
        )
        drafts_by_status = {status: count for status, count in draft_status_raw}

        # Industry distribution
        industry_raw = (
            db.query(Startup.industry, func.count(Startup.id))
            .group_by(Startup.industry)
            .order_by(func.count(Startup.id).desc())
            .all()
        )
        industry_distribution = {industry: count for industry, count in industry_raw if industry}

        # Stage distribution
        stage_raw = (
            db.query(Startup.stage, func.count(Startup.id))
            .group_by(Startup.stage)
            .order_by(func.count(Startup.id).desc())
            .all()
        )
        stage_distribution = {stage: count for stage, count in stage_raw if stage}

        # Recent drafts (last 5)
        recent_drafts = (
            db.query(EmailDraft)
            .order_by(EmailDraft.updated_at.desc())
            .limit(5)
            .all()
        )

        # Profile completeness
        latest_profile = (
            db.query(Profile)
            .order_by(Profile.updated_at.desc())
            .first()
        )
        profile_completeness = latest_profile.profile_completeness if latest_profile else 0

        return {
            "summary": {
                "total_profiles": profile_count,
                "total_startups": startup_count,
                "total_founders": founder_count,
                "total_drafts": draft_count,
                "total_outreach": outreach_count,
                "profile_completeness": profile_completeness,
            },
            "outreach_pipeline": outreach_by_status,
            "drafts_by_status": drafts_by_status,
            "industry_distribution": industry_distribution,
            "stage_distribution": stage_distribution,
            "recent_drafts": [d.to_dict() for d in recent_drafts],
        }
    finally:
        db.close()


@app.post("/api/seed")
def seed_database():
    """
    (Re)seed the database with 35 real Indian startups and their founders.
    Idempotent — skips startups that already exist by name.
    """
    import sys
    import os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
    from data.seed_startups import seed_all

    result = seed_all()
    return result
