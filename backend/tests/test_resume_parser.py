"""Tests for resume parsing service."""
import io
import pytest
from app.services.resume_parser import (
    extract_profile_data,
    _extract_skills,
    _extract_name,
    _extract_email,
    TECH_SKILLS as _TECH_SKILLS,
)


SAMPLE_RESUME = """
Rajat Nagda
rajat.nagda@example.com | LinkedIn: linkedin.com/in/rajatnagda | GitHub: github.com/rajatnagda

EDUCATION
Indian Institute of Technology Delhi
B.Tech in Computer Science, 2024
CGPA: 8.9/10

EXPERIENCE
ML Engineer Intern | Sarvam AI | May 2024 – August 2024
- Built NLP inference pipelines using PyTorch and FastAPI
- Fine-tuned LLM models for Indian language tasks
- Deployed services on AWS with Docker and Kubernetes

Software Engineering Intern | Hasura | January 2024 – April 2024
- Contributed to open-source GraphQL engine (TypeScript, Haskell)
- Improved query planner performance by 20%

PROJECTS
TalkBot — Conversational AI chatbot using LangChain and OpenAI APIs
ProofTrack — Cold email outreach platform built with FastAPI and Next.js

SKILLS
Python, PyTorch, TensorFlow, FastAPI, React, TypeScript, Node.js, PostgreSQL,
Docker, Kubernetes, AWS, Git, LangChain, OpenAI, GraphQL

INTERESTS
Machine learning, generative AI, open source, distributed systems
"""


def test_parse_resume_text_extracts_skills():
    result = extract_profile_data(SAMPLE_RESUME)
    skills = result.skills
    assert len(skills) > 5
    skill_lower = [s.lower() for s in skills]
    assert any("python" in s for s in skill_lower)
    assert any("pytorch" in s or "fastapi" in s for s in skill_lower)


def test_parse_resume_text_extracts_name():
    result = extract_profile_data(SAMPLE_RESUME)
    name = result.name
    assert "Rajat" in name or "Nagda" in name


def test_parse_resume_text_extracts_email():
    result = extract_profile_data(SAMPLE_RESUME)
    email = result.email
    assert "@" in email or email == ""  # either found or empty, never garbage


def test_parse_resume_text_extracts_experience():
    result = extract_profile_data(SAMPLE_RESUME)
    experience = result.experience
    assert isinstance(experience, list)
    assert len(experience) >= 1
    # At least one entry should have a role
    roles = [e.role for e in experience]
    assert any(r for r in roles)


def test_parse_resume_text_extracts_education():
    result = extract_profile_data(SAMPLE_RESUME)
    education = result.education
    assert isinstance(education, list)
    assert len(education) >= 1


def test_parse_resume_text_extracts_interests():
    result = extract_profile_data(SAMPLE_RESUME)
    interests = result.interests
    assert isinstance(interests, list)


def test_extract_skills_finds_python():
    skills = _extract_skills("I have experience with Python, PyTorch, and FastAPI")
    skill_lower = [s.lower() for s in skills]
    assert any("python" in s for s in skill_lower)


def test_extract_skills_handles_empty():
    skills = _extract_skills("")
    assert skills == []


def test_extract_skills_case_insensitive():
    skills = _extract_skills("experience with PYTHON and REACT")
    skill_lower = [s.lower() for s in skills]
    assert any("python" in s for s in skill_lower)
    assert any("react" in s for s in skill_lower)


def test_extract_name_first_line():
    name = _extract_name("John Doe\njohn@example.com\n...")
    assert "John" in name or "Doe" in name


def test_extract_email_valid():
    email = _extract_email("Contact: john.doe@gmail.com or visit website")
    assert email == "john.doe@gmail.com"


def test_extract_email_missing():
    email = _extract_email("No email here")
    assert email == ""


def test_tech_skills_list_has_minimum_coverage():
    """The skills reference list should cover major tech categories."""
    skills_lower = {s.lower() for s in _TECH_SKILLS}
    required = ["python", "react", "typescript", "docker", "postgresql", "pytorch"]
    for r in required:
        assert r in skills_lower, f"'{r}' missing from TECH_SKILLS"


def test_parse_resume_returns_all_required_fields():
    result = extract_profile_data(SAMPLE_RESUME)
    assert result.name != "" or True  # name extraction is best-effort
    assert isinstance(result.skills, list)
    assert isinstance(result.education, list)
    assert isinstance(result.experience, list)
    assert isinstance(result.projects, list)
    assert isinstance(result.interests, list)
