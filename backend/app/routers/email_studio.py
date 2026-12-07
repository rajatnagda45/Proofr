"""
Email studio router — email generation, draft management, test sending.
"""
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.outreach import EmailDraft
from app.models.profile import Profile
from app.models.startup import Founder, Startup
from app.services.matcher import compute_match_score
from app.services.email_generator import generate_email, get_subject_alternatives, generate_followup_email
from app.services.email_sender import send_test_email
from app.config import settings

router = APIRouter()


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class GenerateEmailRequest(BaseModel):
    founder_id: int
    profile_id: int


class UpdateDraftRequest(BaseModel):
    subject: Optional[str] = None
    body: Optional[str] = None
    status: Optional[str] = None


class SendTestRequest(BaseModel):
    test_email: str


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.post("/email/generate")
def generate_email_draft(request: GenerateEmailRequest, db: Session = Depends(get_db)):
    """
    Generate a personalized cold email for a founder using the user's profile.
    Saves as a draft and returns the draft.
    """
    # Fetch profile
    profile = db.query(Profile).filter(Profile.id == request.profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail=f"Profile {request.profile_id} not found.")

    # Fetch founder + startup
    founder = db.query(Founder).filter(Founder.id == request.founder_id).first()
    if not founder:
        raise HTTPException(status_code=404, detail=f"Founder {request.founder_id} not found.")

    startup = founder.startup
    if not startup:
        raise HTTPException(status_code=404, detail="Startup data not found for this founder.")

    # Compute match context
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

    # Generate email
    subject, body = generate_email(
        profile_name=profile.name or "",
        profile_headline=profile.headline or "",
        profile_skills=profile.skills or [],
        profile_summary=profile.summary or "",
        profile_experience=profile.experience or [],
        profile_projects=profile.projects or [],
        profile_interests=profile.interests or [],
        founder_name=founder.name,
        founder_role=founder.role or "",
        founder_background=founder.background_summary or "",
        founder_interests=founder.interests or [],
        startup_name=startup.name,
        startup_description=startup.description or "",
        startup_industry=startup.industry or "",
        startup_tech=startup.tech_stack or [],
        match_reasons=reasons,
        groq_api_key=settings.groq_api_key,
    )

    # Check if a draft already exists for this profile+founder combo
    existing = (
        db.query(EmailDraft)
        .filter(
            EmailDraft.profile_id == request.profile_id,
            EmailDraft.founder_id == request.founder_id,
        )
        .order_by(EmailDraft.created_at.desc())
        .first()
    )

    if existing and existing.status == "draft":
        # Update existing draft
        existing.subject = subject
        existing.body = body
        existing.match_context = {"score": score, "reasons": reasons}
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        draft = existing
    else:
        # Create new draft
        draft = EmailDraft(
            profile_id=request.profile_id,
            founder_id=request.founder_id,
            subject=subject,
            body=body,
            status="draft",
        )
        draft.match_context = {"score": score, "reasons": reasons}
        db.add(draft)
        db.commit()
        db.refresh(draft)

    subject_alts = get_subject_alternatives(
        profile_name=profile.name or "",
        founder_name=founder.name,
        startup_name=startup.name,
        startup_industry=startup.industry or "",
        used_subject=subject,
    )

    return {
        "draft": draft.to_dict(),
        "match_score": score,
        "match_reasons": reasons,
        "generation_method": "groq" if settings.groq_api_key else "template",
        "subject_alternatives": subject_alts,
    }


@router.get("/email/drafts")
def get_all_drafts(db: Session = Depends(get_db)):
    """Return all email drafts, newest first."""
    drafts = db.query(EmailDraft).order_by(EmailDraft.updated_at.desc()).all()
    return {
        "total": len(drafts),
        "drafts": [d.to_dict() for d in drafts],
    }


@router.get("/email/drafts/{email_id}")
def get_draft(email_id: int, db: Session = Depends(get_db)):
    """Return a single email draft by ID."""
    draft = db.query(EmailDraft).filter(EmailDraft.id == email_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail=f"Email draft {email_id} not found.")
    return draft.to_dict()


@router.put("/email/{email_id}")
def update_draft(email_id: int, data: UpdateDraftRequest, db: Session = Depends(get_db)):
    """Update subject, body, or status of an email draft."""
    draft = db.query(EmailDraft).filter(EmailDraft.id == email_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail=f"Email draft {email_id} not found.")

    valid_statuses = {"draft", "sent_test", "reviewed"}
    if data.subject is not None:
        draft.subject = data.subject
    if data.body is not None:
        draft.body = data.body
    if data.status is not None:
        if data.status not in valid_statuses:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status '{data.status}'. Must be one of: {', '.join(valid_statuses)}",
            )
        draft.status = data.status
    draft.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(draft)
    return draft.to_dict()


@router.post("/email/{email_id}/send-test")
def send_test(email_id: int, request: SendTestRequest, db: Session = Depends(get_db)):
    """
    Send a test email to the specified address.
    BACKEND ENFORCES: test_email must equal EMAIL_TEST_RECIPIENT env var.
    """
    draft = db.query(EmailDraft).filter(EmailDraft.id == email_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail=f"Email draft {email_id} not found.")

    if not draft.subject or not draft.body:
        raise HTTPException(
            status_code=400,
            detail="Cannot send email: draft has no subject or body.",
        )

    result = send_test_email(
        to_email=request.test_email,
        subject=draft.subject,
        body=draft.body,
        smtp_host=settings.smtp_host,
        smtp_port=settings.smtp_port,
        smtp_user=settings.smtp_user,
        smtp_password=settings.smtp_password,
        email_test_recipient=settings.email_test_recipient,
    )

    # Update draft status
    draft.status = "sent_test"
    draft.test_sent_to = request.test_email
    draft.test_sent_at = datetime.utcnow()
    draft.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(draft)

    return {
        **result,
        "draft": draft.to_dict(),
    }


@router.post("/email/{draft_id}/followup")
def generate_followup(draft_id: int, db: Session = Depends(get_db)):
    """
    Generate a brief follow-up email based on an existing draft.
    Follow-ups are 3-4 sentences: shorter, softer tone, clear break-up option.
    """
    draft = db.query(EmailDraft).filter(EmailDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail=f"Draft {draft_id} not found.")

    founder = db.query(Founder).filter(Founder.id == draft.founder_id).first()
    profile = db.query(Profile).filter(Profile.id == draft.profile_id).first()

    if not founder or not profile:
        raise HTTPException(status_code=404, detail="Founder or profile not found.")

    startup_name = founder.startup.name if founder.startup else "your company"

    followup_subject, followup_body = generate_followup_email(
        profile_name=profile.name or "",
        founder_name=founder.name,
        startup_name=startup_name,
        original_subject=draft.subject or "",
    )

    followup_draft = EmailDraft(
        profile_id=draft.profile_id,
        founder_id=draft.founder_id,
        subject=followup_subject,
        body=followup_body,
        status="draft",
    )
    followup_draft.match_context = draft.match_context or {}
    db.add(followup_draft)
    db.commit()
    db.refresh(followup_draft)

    return {
        "draft": followup_draft.to_dict(),
        "type": "followup",
        "message": f"Follow-up draft created for {founder.name}",
    }
