import json
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.orm import relationship
from app.database import Base


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    headline = Column(String(500), nullable=True)
    summary = Column(Text, nullable=True)
    _skills = Column("skills", Text, default="[]")
    _education = Column("education", Text, default="[]")
    _experience = Column("experience", Text, default="[]")
    _projects = Column("projects", Text, default="[]")
    _interests = Column("interests", Text, default="[]")
    _achievements = Column("achievements", Text, default="[]")
    raw_text = Column(Text, nullable=True)
    profile_completeness = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    email_drafts = relationship("EmailDraft", back_populates="profile", cascade="all, delete-orphan")
    outreach_records = relationship("OutreachRecord", back_populates="profile", cascade="all, delete-orphan")

    @property
    def skills(self):
        try:
            return json.loads(self._skills) if self._skills else []
        except (json.JSONDecodeError, TypeError):
            return []

    @skills.setter
    def skills(self, value):
        self._skills = json.dumps(value if value is not None else [])

    @property
    def education(self):
        try:
            return json.loads(self._education) if self._education else []
        except (json.JSONDecodeError, TypeError):
            return []

    @education.setter
    def education(self, value):
        self._education = json.dumps(value if value is not None else [])

    @property
    def experience(self):
        try:
            return json.loads(self._experience) if self._experience else []
        except (json.JSONDecodeError, TypeError):
            return []

    @experience.setter
    def experience(self, value):
        self._experience = json.dumps(value if value is not None else [])

    @property
    def projects(self):
        try:
            return json.loads(self._projects) if self._projects else []
        except (json.JSONDecodeError, TypeError):
            return []

    @projects.setter
    def projects(self, value):
        self._projects = json.dumps(value if value is not None else [])

    @property
    def interests(self):
        try:
            return json.loads(self._interests) if self._interests else []
        except (json.JSONDecodeError, TypeError):
            return []

    @interests.setter
    def interests(self, value):
        self._interests = json.dumps(value if value is not None else [])

    @property
    def achievements(self):
        try:
            return json.loads(self._achievements) if self._achievements else []
        except (json.JSONDecodeError, TypeError):
            return []

    @achievements.setter
    def achievements(self, value):
        self._achievements = json.dumps(value if value is not None else [])

    def compute_completeness(self) -> int:
        score = 0
        if self.name:
            score += 15
        if self.email:
            score += 10
        if self.headline:
            score += 10
        if self.summary:
            score += 15
        if self.skills:
            score += 20
        if self.education:
            score += 10
        if self.experience:
            score += 15
        if self.projects:
            score += 5
        return min(score, 100)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "headline": self.headline,
            "summary": self.summary,
            "skills": self.skills,
            "education": self.education,
            "experience": self.experience,
            "projects": self.projects,
            "interests": self.interests,
            "achievements": self.achievements,
            "raw_text": self.raw_text,
            "profile_completeness": self.profile_completeness,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
