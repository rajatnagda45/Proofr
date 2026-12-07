import json
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.database import Base


class EmailDraft(Base):
    __tablename__ = "email_drafts"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"), nullable=False)
    founder_id = Column(Integer, ForeignKey("founders.id"), nullable=False)
    subject = Column(String(500), nullable=True)
    body = Column(Text, nullable=True)
    _match_context = Column("match_context", Text, default="{}")
    status = Column(String(50), default="draft")  # draft/sent_test/reviewed
    test_sent_to = Column(String(255), nullable=True)
    test_sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    profile = relationship("Profile", back_populates="email_drafts")
    founder = relationship("Founder", back_populates="email_drafts")
    outreach_records = relationship("OutreachRecord", back_populates="email_draft")

    @property
    def match_context(self):
        try:
            return json.loads(self._match_context) if self._match_context else {}
        except (json.JSONDecodeError, TypeError):
            return {}

    @match_context.setter
    def match_context(self, value):
        self._match_context = json.dumps(value if value is not None else {})

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "profile_id": self.profile_id,
            "founder_id": self.founder_id,
            "subject": self.subject,
            "body": self.body,
            "match_context": self.match_context,
            "status": self.status,
            "test_sent_to": self.test_sent_to,
            "test_sent_at": self.test_sent_at.isoformat() if self.test_sent_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "founder": self.founder.to_dict() if self.founder else None,
        }


class OutreachRecord(Base):
    __tablename__ = "outreach_records"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"), nullable=False)
    founder_id = Column(Integer, ForeignKey("founders.id"), nullable=False)
    email_draft_id = Column(Integer, ForeignKey("email_drafts.id"), nullable=True)
    # discovered/drafted/sent_test/followed_up/replied/interested/not_interested/archived
    status = Column(String(50), default="discovered")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    profile = relationship("Profile", back_populates="outreach_records")
    founder = relationship("Founder", back_populates="outreach_records")
    email_draft = relationship("EmailDraft", back_populates="outreach_records")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "profile_id": self.profile_id,
            "founder_id": self.founder_id,
            "email_draft_id": self.email_draft_id,
            "status": self.status,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "founder": self.founder.to_dict() if self.founder else None,
            "email_draft": self.email_draft.to_dict() if self.email_draft else None,
        }
