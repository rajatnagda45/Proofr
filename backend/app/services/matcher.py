"""
Matching engine: computes a 0-100 score for each founder/startup against a user profile.

Weights:
  skills       30%
  industry     25%
  experience   20%
  tech_stack   15%
  interests    10%
"""
from __future__ import annotations
import re
from typing import TYPE_CHECKING

# Generic words that add no signal when found in common between two texts.
# These inflate the experience-overlap metric without conveying real alignment.
_STOP_VERBS: frozenset[str] = frozenset({
    "built", "build", "worked", "work", "developed", "develop",
    "created", "create", "designed", "design", "made", "make",
    "implemented", "implement", "managed", "manage", "wrote", "write",
    "helped", "help", "contributed", "contribute", "using", "based",
    "various", "working", "building", "making", "creating", "developing",
    "experience", "skills", "ability", "knowledge", "understanding",
    "responsible", "working", "focused", "building", "startup", "company",
    "product", "platform", "system", "systems", "tools", "team", "years",
})

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

WEIGHTS = {
    "skills": 0.30,
    "industry": 0.25,
    "experience": 0.20,
    "tech_stack": 0.15,
    "interests": 0.10,
}

# Industry → domain-specific keyword groups.
# Generic programming languages (python, js, etc.) are intentionally excluded —
# they are table-stakes for all startups and would inflate every industry score.
# Only domain-specific concepts that meaningfully signal expertise are included.
INDUSTRY_SKILL_MAP: dict[str, list[str]] = {
    "AI": ["machine learning", "deep learning", "pytorch", "tensorflow",
           "nlp", "computer vision", "llm", "rag", "transformers", "huggingface",
           "data science", "neural", "bert", "gpt", "diffusion", "fine-tuning",
           "embedding", "inference", "training", "model", "dataset"],
    "Generative AI": ["llm", "rag", "fine-tuning", "langchain", "openai",
                      "anthropic", "groq", "transformers", "huggingface", "pytorch",
                      "diffusion", "prompt engineering", "vector database", "embedding"],
    "Developer Tools": ["graphql", "rest api", "open source", "cli", "sdk", "devex",
                        "developer experience", "api design", "webhooks", "observability",
                        "monitoring", "debugging", "testing", "ci/cd", "infrastructure"],
    "Fintech": ["payments", "banking", "upi", "kafka", "compliance", "fintech",
                "finance", "lending", "credit", "wallet", "settlement", "reconciliation",
                "risk", "fraud", "kyc", "aml", "neobank", "insurance"],
    "SaaS": ["saas", "b2b", "multi-tenant", "subscription", "customer success",
             "onboarding", "retention", "churn", "mrr", "arr", "product-led growth"],
    "Marketing Tech": ["analytics", "kafka", "personalization", "marketing", "crm",
                       "campaign", "segmentation", "attribution", "conversion", "funnel",
                       "a/b testing", "engagement", "retention", "push notification"],
    "E-commerce": ["payments", "mobile", "ecommerce", "d2c", "inventory", "catalog",
                   "checkout", "cart", "fulfilment", "recommendation", "search"],
    "Logistics": ["react native", "maps", "routing", "operations", "mobile",
                  "last-mile", "tracking", "fleet", "dispatch", "geocoding"],
    "Communication": ["telephony", "sms", "voice", "voip", "erlang", "websocket",
                      "real-time", "audio", "video call", "signaling", "webrtc"],
    "Voice": ["asr", "nlp", "speech", "voice", "audio", "tts", "stt",
              "acoustic model", "language model", "indic", "multilingual"],
    "Retail Tech": ["computer vision", "recommendation", "inventory", "planogram",
                    "shelf detection", "image recognition", "retail analytics"],
    "Sales Tech": ["nlp", "analytics", "sales intelligence", "call analytics",
                   "conversation intelligence", "crm integration", "coaching"],
    "CRM": ["customer relationship", "pipeline", "lead", "deal", "contact",
            "automation", "workflow", "salesforce", "hubspot", "integration"],
    "Neobank": ["fintech", "mobile banking", "upi", "kafka", "savings", "investment",
                "credit score", "neobank", "digital bank"],
    "Investing": ["finance", "portfolio", "stock", "mutual fund", "smallcase",
                  "wealth management", "brokerage", "zerodha", "demat"],
    "Lending": ["fintech", "lending", "credit", "nbfc", "underwriting", "collections",
                "bnpl", "django", "aws", "credit scoring"],
    "Content Creation": ["ffmpeg", "media", "video editing", "aws media",
                         "transcoding", "cdn", "streaming", "content generation"],
    "Video": ["pytorch", "computer vision", "ffmpeg", "media", "cv",
              "video generation", "face synthesis", "talking head", "deepfake detection"],
    "Agentic AI": ["langchain", "openai", "agents", "tool use", "function calling",
                   "workflow automation", "orchestration", "mcp", "multi-agent"],
}


def _normalise(text: str) -> str:
    return text.lower().strip()


def _tokenise(text: str) -> set[str]:
    """Split text into lowercase tokens, also keep bigrams for multi-word skills."""
    words = re.findall(r"[a-z0-9#\+\.]+", _normalise(text))
    bigrams = {f"{words[i]} {words[i+1]}" for i in range(len(words) - 1)}
    return set(words) | bigrams


def _list_to_tokens(lst: list) -> set[str]:
    combined = " ".join(str(item) for item in lst if item)
    return _tokenise(combined)


def _jaccard_overlap(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    intersection = len(a & b)
    union = len(a | b)
    return intersection / union if union > 0 else 0.0


def _overlap_ratio(profile_set: set[str], target_set: set[str]) -> float:
    """What fraction of target skills appear in profile?"""
    if not target_set:
        return 0.0
    matched = len(profile_set & target_set)
    return matched / len(target_set)


# ---------------------------------------------------------------------------
# Individual dimension scorers
# ---------------------------------------------------------------------------

def _score_skills(profile_skills: list[str], startup_tech: list[str]) -> tuple[float, list[str]]:
    """Compare profile skills against startup tech stack."""
    p_tokens = _list_to_tokens(profile_skills)
    s_tokens = _list_to_tokens(startup_tech)

    matched = [s for s in startup_tech if _normalise(s) in p_tokens
               or any(_normalise(s) in tok for tok in p_tokens)]

    ratio = _overlap_ratio(p_tokens, s_tokens)
    # Cap score at 1.0
    score = min(ratio * 2.5, 1.0)  # 40% overlap → full score

    reasons = []
    if matched:
        reasons.append(f"You know {', '.join(matched[:4])} — directly matching their tech stack")
    return score, reasons


def _score_industry(profile_skills: list[str],
                    profile_experience: list[dict],
                    profile_interests: list[str],
                    industry: str) -> tuple[float, list[str]]:
    """How well does the profile align with this industry?"""
    # Find relevant keyword set for the industry
    industry_keywords: list[str] = []
    for key, kws in INDUSTRY_SKILL_MAP.items():
        if _normalise(key) in _normalise(industry):
            industry_keywords.extend(kws)
    if not industry_keywords:
        # Generic fallback
        industry_keywords = list(INDUSTRY_SKILL_MAP["SaaS"])

    keyword_set = set(industry_keywords)

    # Combine profile signals
    profile_text = " ".join(
        profile_skills
        + [str(e.get("role", "")) + " " + str(e.get("description", ""))
           for e in (profile_experience or [])]
        + profile_interests
    )
    p_tokens = _tokenise(profile_text)

    matched_kws = [kw for kw in keyword_set if kw in p_tokens]
    ratio = len(matched_kws) / len(keyword_set) if keyword_set else 0.0
    score = min(ratio * 3.0, 1.0)

    reasons = []
    if score > 0.3:
        reasons.append(f"Your background aligns with the {industry} space")
    return score, reasons


def _score_experience(profile_experience: list[dict],
                      founder_background: str,
                      startup_description: str) -> tuple[float, list[str]]:
    """Semantic keyword overlap between profile experience and founder/startup context."""
    exp_text = " ".join(
        str(e.get("role", "")) + " " + str(e.get("company", "")) + " " + str(e.get("description", ""))
        for e in (profile_experience or [])
    )
    target_text = (founder_background or "") + " " + (startup_description or "")

    p_tokens = _tokenise(exp_text)
    t_tokens = _tokenise(target_text)

    # Remove very common stop words
    stop = {"the", "a", "an", "and", "or", "in", "at", "of", "for", "to", "is",
            "are", "was", "with", "on", "by", "from", "it", "their", "this",
            "that", "has", "have", "been", "be", "as", "into"}
    p_tokens -= stop
    t_tokens -= stop

    score = min(_jaccard_overlap(p_tokens, t_tokens) * 10, 1.0)
    reasons = []
    common = p_tokens & t_tokens
    # Filter out stop words, generic verbs, and short tokens
    meaningful = [
        t for t in sorted(common)
        if len(t) > 5 and t not in _STOP_VERBS and not t.isdigit()
    ][:3]
    if meaningful:
        if len(meaningful) == 1:
            reasons.append(f"Relevant background overlap: {meaningful[0]}")
        else:
            reasons.append(f"Domain overlap in your background: {', '.join(meaningful)}")
    return score, reasons


def _score_tech_stack(profile_skills: list[str], startup_tech: list[str]) -> tuple[float, list[str]]:
    """Direct match of profile skills against startup's declared tech stack."""
    p_set = {_normalise(s) for s in profile_skills}
    matched = []
    for tech in startup_tech:
        tech_lower = _normalise(tech)
        if tech_lower in p_set or any(tech_lower in p for p in p_set):
            matched.append(tech)

    ratio = len(matched) / len(startup_tech) if startup_tech else 0.0
    score = min(ratio * 2.0, 1.0)
    reasons = []
    if matched:
        reasons.append(f"Direct tech stack match: {', '.join(matched[:5])}")
    return score, reasons


def _score_interests(profile_interests: list[str],
                     founder_interests: list[str]) -> tuple[float, list[str]]:
    """Overlap between profile interests and founder interests."""
    p_tokens = _list_to_tokens(profile_interests)
    f_tokens = _list_to_tokens(founder_interests)

    score = min(_jaccard_overlap(p_tokens, f_tokens) * 5, 1.0)
    reasons = []
    matched_interests = [i for i in founder_interests
                         if any(tok in p_tokens for tok in _tokenise(i))]
    if matched_interests:
        reasons.append(f"Shared interest in: {', '.join(matched_interests[:3])}")
    return score, reasons


# ---------------------------------------------------------------------------
# Main scoring function
# ---------------------------------------------------------------------------

def compute_match_score(
    profile_skills: list[str],
    profile_experience: list[dict],
    profile_interests: list[str],
    founder_interests: list[str],
    founder_background: str,
    startup_industry: str,
    startup_tech: list[str],
    startup_description: str,
) -> tuple[int, list[str]]:
    """
    Returns (score 0-100, list_of_reasons).
    """
    s_skills, r_skills = _score_skills(profile_skills, startup_tech)
    s_industry, r_industry = _score_industry(profile_skills, profile_experience,
                                             profile_interests, startup_industry)
    s_experience, r_experience = _score_experience(profile_experience,
                                                   founder_background, startup_description)
    s_tech, r_tech = _score_tech_stack(profile_skills, startup_tech)
    s_interests, r_interests = _score_interests(profile_interests, founder_interests)

    weighted = (
        s_skills * WEIGHTS["skills"]
        + s_industry * WEIGHTS["industry"]
        + s_experience * WEIGHTS["experience"]
        + s_tech * WEIGHTS["tech_stack"]
        + s_interests * WEIGHTS["interests"]
    )

    # Normalise to 0-100; floor of 5 means zero-match profiles still show a score
    score = max(5, min(100, int(round(weighted * 100))))

    reasons = r_skills + r_industry + r_experience + r_tech + r_interests
    # Deduplicate reasons
    seen_r: set[str] = set()
    unique_reasons: list[str] = []
    for r in reasons:
        key = r[:40]
        if key not in seen_r:
            seen_r.add(key)
            unique_reasons.append(r)

    if not unique_reasons:
        unique_reasons = [f"Potential fit with {startup_industry} startup"]

    return score, unique_reasons[:5]


def compute_all_matches(profile_id: int, db: "Session") -> list[dict]:
    """
    Compute match scores for all founders against the given profile.
    Returns sorted list of dicts with founder info + score + reasons.
    """
    from app.models.profile import Profile
    from app.models.startup import Founder, Startup

    profile = db.query(Profile).filter(Profile.id == profile_id).first()
    if not profile:
        return []

    profile_skills = profile.skills or []
    profile_experience = profile.experience or []
    profile_interests = profile.interests or []

    founders = db.query(Founder).join(Startup).all()
    results = []

    for founder in founders:
        startup = founder.startup
        if not startup:
            continue

        score, reasons = compute_match_score(
            profile_skills=profile_skills,
            profile_experience=profile_experience,
            profile_interests=profile_interests,
            founder_interests=founder.interests or [],
            founder_background=founder.background_summary or "",
            startup_industry=startup.industry or "",
            startup_tech=startup.tech_stack or [],
            startup_description=startup.description or "",
        )

        results.append({
            "founder": founder,
            "startup": startup,
            "score": score,
            "reasons": reasons,
        })

    # Sort by score descending
    results.sort(key=lambda x: x["score"], reverse=True)
    return results
