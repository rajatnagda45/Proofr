import json
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.database import Base


class Startup(Base):
    __tablename__ = "startups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    website = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    industry = Column(String(255), nullable=True, index=True)
    hq_city = Column(String(255), nullable=True)
    stage = Column(String(100), nullable=True, index=True)
    _tech_stack = Column("tech_stack", Text, default="[]")
    source_url = Column(String(500), nullable=True)
    source_verified = Column(Boolean, default=False)
    founded_year = Column(Integer, nullable=True)
    employee_count_range = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    founders = relationship("Founder", back_populates="startup", cascade="all, delete-orphan")

    @property
    def tech_stack(self):
        try:
            return json.loads(self._tech_stack) if self._tech_stack else []
        except (json.JSONDecodeError, TypeError):
            return []

    @tech_stack.setter
    def tech_stack(self, value):
        self._tech_stack = json.dumps(value if value is not None else [])

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "website": self.website,
            "description": self.description,
            "industry": self.industry,
            "hq_city": self.hq_city,
            "stage": self.stage,
            "tech_stack": self.tech_stack,
            "source_url": self.source_url,
            "source_verified": self.source_verified,
            "founded_year": self.founded_year,
            "employee_count_range": self.employee_count_range,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Founder(Base):
    __tablename__ = "founders"

    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, ForeignKey("startups.id"), nullable=False)
    name = Column(String(255), nullable=False, index=True)
    role = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    email_status = Column(String(50), default="none")  # none/discovered/domain_valid/verified
    linkedin_url = Column(String(500), nullable=True)
    background_summary = Column(Text, nullable=True)
    _previous_companies = Column("previous_companies", Text, default="[]")
    education_background = Column(String(500), nullable=True)
    _interests = Column("interests", Text, default="[]")
    source_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    startup = relationship("Startup", back_populates="founders")
    email_drafts = relationship("EmailDraft", back_populates="founder", cascade="all, delete-orphan")
    outreach_records = relationship("OutreachRecord", back_populates="founder", cascade="all, delete-orphan")

    @property
    def previous_companies(self):
        try:
            return json.loads(self._previous_companies) if self._previous_companies else []
        except (json.JSONDecodeError, TypeError):
            return []

    @previous_companies.setter
    def previous_companies(self, value):
        self._previous_companies = json.dumps(value if value is not None else [])

    @property
    def interests(self):
        try:
            return json.loads(self._interests) if self._interests else []
        except (json.JSONDecodeError, TypeError):
            return []

    @interests.setter
    def interests(self, value):
        self._interests = json.dumps(value if value is not None else [])

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "startup_id": self.startup_id,
            "name": self.name,
            "role": self.role,
            "email": self.email,
            "email_status": self.email_status,
            "linkedin_url": self.linkedin_url,
            "background_summary": self.background_summary,
            "previous_companies": self.previous_companies,
            "education_background": self.education_background,
            "interests": self.interests,
            "source_url": self.source_url,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "startup": self.startup.to_dict() if self.startup else None,
        }
