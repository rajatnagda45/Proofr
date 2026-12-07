"""
Outreach router — CRM-style tracking of founder outreach pipeline.
"""
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.outreach import OutreachRecord, EmailDraft
from app.models.profile import Profile
from app.models.startup import Founder

router = APIRouter()

VALID_STATUSES = {
    "discovered", "drafted", "sent_test", "followed_up",
    "replied", "interested", "not_interested", "archived",
}


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class OutreachCreate(BaseModel):
    profile_id: int
    founder_id: int
    email_draft_id: Optional[int] = None
    status: str = "discovered"
    notes: Optional[str] = None


class OutreachUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    email_draft_id: Optional[int] = None


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/outreach")
def get_all_outreach(db: Session = Depends(get_db)):
    """Return all outreach records with founder + draft details."""
    records = db.query(OutreachRecord).order_by(OutreachRecord.updated_at.desc()).all()
    return {
        "total": len(records),
        "records": [r.to_dict() for r in records],
    }


@router.post("/outreach", status_code=201)
def create_outreach(data: OutreachCreate, db: Session = Depends(get_db)):
    """Create a new outreach record."""
    # Validate foreign keys
    profile = db.query(Profile).filter(Profile.id == data.profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail=f"Profile {data.profile_id} not found.")

    founder = db.query(Founder).filter(Founder.id == data.founder_id).first()
    if not founder:
        raise HTTPException(status_code=404, detail=f"Founder {data.founder_id} not found.")

    if data.email_draft_id:
        draft = db.query(EmailDraft).filter(EmailDraft.id == data.email_draft_id).first()
        if not draft:
            raise HTTPException(
                status_code=404,
                detail=f"Email draft {data.email_draft_id} not found.",
            )

    if data.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{data.status}'. Must be one of: {', '.join(sorted(VALID_STATUSES))}",
        )

    # Prevent duplicate active records for same profile+founder
    existing = (
        db.query(OutreachRecord)
        .filter(
            OutreachRecord.profile_id == data.profile_id,
            OutreachRecord.founder_id == data.founder_id,
            OutreachRecord.status.notin_(["archived", "not_interested"]),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=(
                f"An active outreach record already exists for this founder "
                f"(id={existing.id}, status={existing.status}). "
                "Update the existing record or archive it first."
            ),
        )

    record = OutreachRecord(
        profile_id=data.profile_id,
        founder_id=data.founder_id,
        email_draft_id=data.email_draft_id,
        status=data.status,
        notes=data.notes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record.to_dict()


@router.put("/outreach/{record_id}")
def update_outreach(record_id: int, data: OutreachUpdate, db: Session = Depends(get_db)):
    """Update status, notes, or linked email draft for an outreach record."""
    record = db.query(OutreachRecord).filter(OutreachRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail=f"Outreach record {record_id} not found.")

    if data.status is not None:
        if data.status not in VALID_STATUSES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status '{data.status}'. Must be one of: {', '.join(sorted(VALID_STATUSES))}",
            )
        record.status = data.status

    if data.notes is not None:
        record.notes = data.notes

    if data.email_draft_id is not None:
        draft = db.query(EmailDraft).filter(EmailDraft.id == data.email_draft_id).first()
        if not draft:
            raise HTTPException(
                status_code=404,
                detail=f"Email draft {data.email_draft_id} not found.",
            )
        record.email_draft_id = data.email_draft_id

    record.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(record)
    return record.to_dict()


@router.get("/outreach/{record_id}")
def get_outreach_record(record_id: int, db: Session = Depends(get_db)):
    """Return a single outreach record."""
    record = db.query(OutreachRecord).filter(OutreachRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail=f"Outreach record {record_id} not found.")
    return record.to_dict()
