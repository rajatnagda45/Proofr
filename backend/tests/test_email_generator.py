"""Tests for the email generation service."""
import pytest
from app.services.email_generator import (
    generate_email,
    generate_email_template,
    _get_specific_detail,
    _get_shared_tech,
    _get_project_ref,
    _get_shared_interest,
    _get_problem_space,
)


SAMPLE_PROFILE = {
    "profile_name": "Rajat Nagda",
    "profile_headline": "Full-Stack & ML Engineer",
    "profile_skills": ["Python", "React", "FastAPI", "PyTorch"],
    "profile_summary": "CS student interested in AI and product engineering",
    "profile_experience": [{"role": "ML Engineer Intern", "company": "AI Corp",
                             "description": "Built NLP pipelines and REST APIs"}],
    "profile_projects": [{"name": "TalkBot", "description": "Conversational AI chatbot"}],
    "profile_interests": ["machine learning", "open source"],
}

SAMPLE_FOUNDER = {
    "founder_name": "Pratyush Kumar",
    "founder_role": "Co-founder & CEO",
    "founder_background": "PhD from IISc, led speech team at Microsoft, co-founded Sarvam AI",
    "founder_interests": ["AI for India", "speech recognition", "low-resource NLP"],
    "startup_name": "Sarvam AI",
    "startup_description": "Building state-of-the-art AI models for Indian languages including speech-to-text and LLMs",
    "startup_industry": "AI / Generative AI",
    "startup_tech": ["PyTorch", "Python", "CUDA", "FastAPI"],
    "match_reasons": [
        "You know PyTorch, Python, FastAPI — directly matching their tech stack",
        "Your background aligns with the AI / Generative AI space",
    ],
}


def test_generate_email_returns_subject_and_body():
    subject, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    assert isinstance(subject, str)
    assert isinstance(body, str)
    assert len(subject) > 5
    assert len(body) > 50


def test_email_body_starts_with_hi():
    _, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    assert body.startswith("Hi Pratyush")


def test_email_contains_startup_name():
    _, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    assert "Sarvam AI" in body


def test_email_contains_sender_name():
    _, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    assert "Rajat" in body


def test_email_no_unresolved_placeholders():
    """Email must not contain {curly_brace} template placeholders."""
    _, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    import re
    placeholders = re.findall(r"\{[a-z_]+\}", body)
    assert placeholders == [], f"Unresolved placeholders found: {placeholders}"


def test_subject_contains_sender_name_or_startup():
    subject, _ = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    assert "Rajat" in subject or "Sarvam AI" in subject or "Sarvam" in subject


def test_email_no_generic_built_reason_in_body():
    """The word 'built' as a standalone match reason should not appear verbatim."""
    _, body = generate_email(**SAMPLE_PROFILE, **SAMPLE_FOUNDER)
    # It may appear in context ("having built X") but NOT as a bare reason
    assert "context: built" not in body.lower()


def test_generate_email_with_empty_profile():
    """Should fall back gracefully with minimal profile."""
    subject, body = generate_email(
        profile_name="",
        profile_headline="",
        profile_skills=[],
        profile_summary="",
        profile_experience=[],
        profile_projects=[],
        profile_interests=[],
        **SAMPLE_FOUNDER,
    )
    assert len(body) > 50
    assert len(subject) > 5


def test_generate_email_with_no_tech_overlap():
    """Should still produce valid email when profile tech doesn't match startup tech."""
    subject, body = generate_email(
        **SAMPLE_PROFILE,
        founder_name="Sasidhar Rao",
        founder_role="Co-founder",
        founder_background="Payments expert, built Cashfree from scratch",
        founder_interests=["fintech", "payments", "India"],
        startup_name="Cashfree",
        startup_description="Payment gateway and banking API platform for Indian businesses",
        startup_industry="Fintech",
        startup_tech=["Java", "Go", "Kafka", "Cassandra"],
        match_reasons=["Potential fit with Fintech startup"],
    )
    assert "Cashfree" in body
    assert len(body) > 50


def test_get_specific_detail_shortens_long_sentences():
    long_desc = "A" * 200 + ". Rest of description."
    result = _get_specific_detail(long_desc, "AI", "TestCo")
    assert len(result) <= 125


def test_get_shared_tech_finds_common():
    result = _get_shared_tech(["Python", "React", "Docker"], ["Python", "FastAPI", "Docker"])
    assert "Python" in result or "Docker" in result


def test_get_shared_tech_fallback_no_match():
    result = _get_shared_tech(["Python", "React"], ["Erlang", "Haskell"])
    assert "Python" in result or "React" in result


def test_get_project_ref_uses_first_project():
    result = _get_project_ref([{"name": "MyProject"}], [])
    assert "MyProject" in result


def test_get_project_ref_uses_experience_fallback():
    result = _get_project_ref([], [{"role": "SWE", "company": "Acme"}])
    assert "SWE" in result or "Acme" in result


def test_get_shared_interest_finds_overlap():
    result = _get_shared_interest(["machine learning", "NLP"], ["NLP", "speech recognition"])
    assert "NLP" in result


def test_get_problem_space_payment_detection():
    result = _get_problem_space("Payment solutions for Indian businesses", "Fintech")
    assert "financial" in result.lower() or "payment" in result.lower()
