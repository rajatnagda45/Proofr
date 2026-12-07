"""Tests for the 5-dimension weighted matching engine."""
import pytest
from app.services.matcher import (
    compute_match_score,
    _score_skills,
    _score_industry,
    _score_experience,
    _score_tech_stack,
    _score_interests,
    _tokenise,
    _jaccard_overlap,
    _overlap_ratio,
)


# ---------------------------------------------------------------------------
# Tokeniser
# ---------------------------------------------------------------------------

def test_tokenise_basic():
    tokens = _tokenise("Python, React.js, Node")
    assert "python" in tokens
    assert "react.js" in tokens
    assert "node" in tokens


def test_tokenise_produces_bigrams():
    tokens = _tokenise("machine learning deep learning")
    assert "machine learning" in tokens
    assert "deep learning" in tokens


def test_tokenise_empty():
    assert _tokenise("") == set()


# ---------------------------------------------------------------------------
# Overlap helpers
# ---------------------------------------------------------------------------

def test_jaccard_overlap_full():
    a = {"python", "react"}
    assert _jaccard_overlap(a, a) == 1.0


def test_jaccard_overlap_zero():
    assert _jaccard_overlap({"python"}, {"go"}) == 0.0


def test_jaccard_overlap_empty():
    assert _jaccard_overlap(set(), {"python"}) == 0.0


def test_overlap_ratio_partial():
    profile = {"python", "react", "typescript"}
    target = {"python", "java"}
    ratio = _overlap_ratio(profile, target)
    assert ratio == 0.5  # 1 of 2 target items matched


# ---------------------------------------------------------------------------
# Dimension scorers
# ---------------------------------------------------------------------------

def test_score_skills_full_match():
    score, reasons = _score_skills(
        ["Python", "React", "TypeScript"],
        ["Python", "React", "TypeScript"],
    )
    assert score == 1.0
    assert any("Python" in r or "React" in r for r in reasons)


def test_score_skills_no_match():
    score, reasons = _score_skills(
        ["Python", "React"],
        ["Erlang", "Haskell", "Rust"],
    )
    assert score < 0.3


def test_score_skills_partial_match():
    score, reasons = _score_skills(
        ["Python", "PyTorch", "React"],
        ["Python", "PyTorch", "CUDA", "Triton", "Rust"],
    )
    assert 0.0 < score < 1.0


def test_score_industry_ai_with_ml_profile():
    score, _ = _score_industry(
        ["PyTorch", "TensorFlow", "NLP", "LLM", "RAG"],
        [],
        ["machine learning"],
        "AI",
    )
    assert score > 0.4


def test_score_industry_fintech_with_ml_profile():
    """Pure ML profile should score low on Fintech (no domain-specific Fintech skills)."""
    score, _ = _score_industry(
        ["PyTorch", "TensorFlow", "NLP"],
        [],
        ["machine learning"],
        "Fintech",
    )
    assert score < 0.4


def test_score_experience_no_generic_words_in_reasons():
    """'built', 'worked', etc. must not appear as match reasons."""
    _, reasons = _score_experience(
        [{"role": "Engineer", "company": "Startup", "description": "built and worked on systems"}],
        "built payment systems worked at Flipkart",
        "building payment infrastructure",
    )
    for r in reasons:
        assert "built" not in r.lower()
        assert "worked" not in r.lower()


def test_score_experience_meaningful_overlap():
    _, reasons = _score_experience(
        [{"role": "ML Engineer", "company": "Acme", "description": "NLP pipelines, transformer fine-tuning"}],
        "PhD in NLP, transformer research at IISc, published papers on language models",
        "Building transformer-based language models for Indian languages",
    )
    # Should find domain-specific overlap like "language", "transformer", "nlp"
    has_meaningful_reason = any(
        "language" in r.lower() or "transformer" in r.lower() or "nlp" in r.lower()
        for r in reasons
    )
    assert has_meaningful_reason or len(reasons) == 0  # either meaningful or no reason (not generic)


def test_score_tech_stack_exact():
    score, reasons = _score_tech_stack(
        ["python", "react", "postgresql", "docker"],
        ["Python", "React", "PostgreSQL"],
    )
    assert score >= 0.5
    assert any("Python" in r or "React" in r for r in reasons)


def test_score_interests_overlap():
    score, reasons = _score_interests(
        ["machine learning", "open source", "distributed systems"],
        ["machine learning", "NLP", "AI for India"],
    )
    assert score > 0.0
    assert any("machine learning" in r or "NLP" in r for r in reasons)


def test_score_interests_no_overlap():
    score, _ = _score_interests(
        ["gaming", "mobile apps"],
        ["finance", "wealth management"],
    )
    assert score < 0.3


# ---------------------------------------------------------------------------
# Full scoring
# ---------------------------------------------------------------------------

def test_compute_match_score_returns_tuple():
    score, reasons = compute_match_score(
        profile_skills=["Python", "PyTorch"],
        profile_experience=[],
        profile_interests=["machine learning"],
        founder_interests=["AI", "NLP"],
        founder_background="ML researcher",
        startup_industry="AI",
        startup_tech=["PyTorch", "Python"],
        startup_description="AI startup",
    )
    assert isinstance(score, int)
    assert isinstance(reasons, list)
    assert 5 <= score <= 100


def test_compute_match_score_ai_startup_scores_higher_than_fintech():
    """An ML engineer should score significantly higher with AI startups than Fintech."""
    ml_profile = {
        "profile_skills": ["Python", "PyTorch", "TensorFlow", "NLP", "LLM", "RAG", "FastAPI"],
        "profile_experience": [{"role": "ML Engineer", "company": "AI Lab",
                                 "description": "Fine-tuned LLMs, built NLP inference pipelines"}],
        "profile_interests": ["machine learning", "generative AI", "open source"],
    }

    ai_score, _ = compute_match_score(
        **ml_profile,
        founder_interests=["machine learning", "AI for India"],
        founder_background="PhD in ML from IIT, co-founded AI company",
        startup_industry="AI / Generative AI",
        startup_tech=["PyTorch", "CUDA", "Python", "FastAPI"],
        startup_description="State-of-the-art LLM models for Indian languages",
    )

    fintech_score, _ = compute_match_score(
        **ml_profile,
        founder_interests=["fintech", "payments", "banking"],
        founder_background="IIT grad, built payment systems at Flipkart, co-founded Razorpay",
        startup_industry="Fintech",
        startup_tech=["Java", "Go", "Kafka", "Cassandra", "AWS"],
        startup_description="Full-stack payment solutions for Indian businesses",
    )

    assert ai_score > fintech_score, (
        f"AI score ({ai_score}) should exceed Fintech score ({fintech_score}) for ML engineer"
    )
    assert (ai_score - fintech_score) >= 20, (
        f"Score gap should be ≥20 points, got {ai_score - fintech_score}"
    )


def test_compute_match_score_minimum_floor():
    """Score should never go below 5 even for zero-overlap profile."""
    score, _ = compute_match_score(
        profile_skills=[],
        profile_experience=[],
        profile_interests=[],
        founder_interests=[],
        founder_background="",
        startup_industry="Fintech",
        startup_tech=[],
        startup_description="",
    )
    assert score >= 5


def test_compute_match_score_reasons_are_non_empty():
    score, reasons = compute_match_score(
        profile_skills=["Python", "React"],
        profile_experience=[],
        profile_interests=[],
        founder_interests=[],
        founder_background="",
        startup_industry="SaaS",
        startup_tech=["React", "Node.js"],
        startup_description="B2B SaaS platform",
    )
    assert len(reasons) >= 1


def test_compute_match_score_no_duplicate_reasons():
    _, reasons = compute_match_score(
        profile_skills=["Python", "PyTorch", "React"],
        profile_experience=[{"role": "ML Eng", "company": "X", "description": "PyTorch"}],
        profile_interests=["machine learning"],
        founder_interests=["machine learning"],
        founder_background="ML researcher",
        startup_industry="AI",
        startup_tech=["PyTorch", "Python"],
        startup_description="AI company",
    )
    # First 40 chars are used as dedup key — check no two start the same
    prefixes = [r[:40] for r in reasons]
    assert len(prefixes) == len(set(prefixes))
