"""
Profile router — handles user profile CRUD and resume upload/parsing.
"""
import os
from datetime import datetime
from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.profile import Profile
from app.services.resume_parser import parse_resume_file

router = APIRouter()

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class ProfileCreate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    headline: Optional[str] = None
    summary: Optional[str] = None
    skills: Optional[list[str]] = None
    education: Optional[list[Any]] = None
    experience: Optional[list[Any]] = None
    projects: Optional[list[Any]] = None
    interests: Optional[list[str]] = None
    achievements: Optional[list[str]] = None


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    headline: Optional[str] = None
    summary: Optional[str] = None
    skills: Optional[list[str]] = None
    education: Optional[list[Any]] = None
    experience: Optional[list[Any]] = None
    projects: Optional[list[Any]] = None
    interests: Optional[list[str]] = None
    achievements: Optional[list[str]] = None


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _apply_update(profile: Profile, data: dict) -> None:
    """Apply non-None fields from data dict to profile instance."""
    for field, value in data.items():
        if value is not None:
            setattr(profile, field, value)
    profile.profile_completeness = profile.compute_completeness()
    profile.updated_at = datetime.utcnow()


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/profile")
def get_profile(db: Session = Depends(get_db)):
    """Return the most recently updated profile (single-user mode)."""
    profile = db.query(Profile).order_by(Profile.updated_at.desc()).first()
    if not profile:
        raise HTTPException(status_code=404, detail="No profile found. Create one first.")
    return profile.to_dict()


@router.post("/profile/create", status_code=201)
def create_profile(data: ProfileCreate, db: Session = Depends(get_db)):
    """Create a new profile."""
    profile = Profile()
    _apply_update(profile, data.model_dump(exclude_none=False))
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile.to_dict()


@router.put("/profile/{profile_id}")
def update_profile(profile_id: int, data: ProfileUpdate, db: Session = Depends(get_db)):
    """Update an existing profile by ID."""
    profile = db.query(Profile).filter(Profile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail=f"Profile {profile_id} not found.")
    update_data = data.model_dump(exclude_unset=True)
    _apply_update(profile, update_data)
    db.commit()
    db.refresh(profile)
    return profile.to_dict()


@router.post("/profile/upload-resume")
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Upload a PDF or DOCX resume.
    Returns extracted structured data WITHOUT saving to DB automatically.
    Frontend can then call PUT /api/profile/{id} to persist the data.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided.")

    fname_lower = file.filename.lower()
    if not (fname_lower.endswith(".pdf") or fname_lower.endswith(".docx")):
        raise HTTPException(
            status_code=400,
            detail="Only PDF (.pdf) and Word (.docx) files are supported.",
        )

    file_bytes = await file.read()
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Maximum size is {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        parsed = parse_resume_file(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    # Save the uploaded file for reference
    upload_dir = os.path.join(os.path.dirname(__file__), "../../uploads")
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = "".join(c if c.isalnum() or c in "._-" else "_" for c in file.filename)
    upload_path = os.path.join(upload_dir, safe_name)
    with open(upload_path, "wb") as f:
        f.write(file_bytes)

    # Return structured parsed data
    return {
        "success": True,
        "filename": file.filename,
        "extracted_data": {
            "name": parsed.name,
            "email": parsed.email,
            "phone": parsed.phone,
            "linkedin": parsed.linkedin,
            "github": parsed.github,
            "headline": parsed.name,  # Use name as default headline if none
            "summary": parsed.summary,
            "skills": parsed.skills,
            "education": [e.model_dump() for e in parsed.education],
            "experience": [e.model_dump() for e in parsed.experience],
            "projects": [p.model_dump() for p in parsed.projects],
            "interests": parsed.interests,
            "achievements": parsed.achievements,
            "raw_text": parsed.raw_text[:2000],  # Truncate for response size
        },
    }
