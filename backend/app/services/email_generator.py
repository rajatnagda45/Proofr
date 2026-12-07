"""
Email generator: creates personalized cold emails using template-based approach.
Optionally uses Groq API (free tier) if GROQ_API_KEY is set.
Always falls back to deterministic template-based generation.
Target: 150-250 words, professional but human tone.
"""
from __future__ import annotations
import random
import re
from typing import Optional


# ---------------------------------------------------------------------------
# Template components
# ---------------------------------------------------------------------------

OPENERS = [
    "I came across {startup_name} recently and was genuinely impressed by {specific_detail}.",
    "I've been following {startup_name}'s work on {specific_detail} — it's exactly the kind of problem I find fascinating.",
    "Your work at {startup_name} building {specific_detail} caught my attention, and I wanted to reach out.",
    "{startup_name}'s approach to {specific_detail} resonated with me, so I decided to write.",
    "I've been exploring the {industry} space and {startup_name}'s focus on {specific_detail} stood out to me.",
]

CONNECTORS = [
    "I'm {name}, {headline}. {connection_statement}",
    "My name is {name} — {headline}. {connection_statement}",
    "I'm {name}. {headline}. {connection_statement}",
]

CONNECTION_TEMPLATES = [
    "I've worked with {shared_tech} and built {project_ref}, which makes me genuinely curious about how {startup_name} solves {problem_space}.",
    "Having spent time building with {shared_tech}, I appreciate the complexity behind what {startup_name} is doing.",
    "My experience with {shared_tech} and interest in {shared_interest} gives me a sense of how hard the problems you're tackling really are.",
    "I've been building {project_ref} using {shared_tech}, so the technical challenges at {startup_name} are ones I think about.",
]

CTAS = [
    "Would you be open to a 20-minute call? I'd love to learn more about what you're building and how I might contribute.",
    "I'd appreciate even a brief conversation — 15 minutes — to learn what challenges the team is currently focused on.",
    "If there's an opportunity to contribute, I'd welcome a short call. No pressure if the timing isn't right.",
    "Would you be willing to share what the team is working on this quarter? I'm genuinely interested and happy to start there.",
    "I'd love to explore if there's a fit — even a quick 15-minute intro would mean a lot.",
]

CLOSINGS = [
    "Thanks for taking the time to read this.",
    "I appreciate you reading this far.",
    "Thank you for your time.",
    "I hope to hear from you.",
]


def _pick(lst: list[str], seed: int = 0) -> str:
    return lst[seed % len(lst)]


def _get_specific_detail(startup_description: str, industry: str, startup_name: str) -> str:
    """Extract a specific, concrete detail about what the startup does."""
    if not startup_description:
        return f"what you're building in the {industry} space"

    # Try to extract first sentence
    sentences = re.split(r"(?<=[.!?])\s+", startup_description.strip())
    if sentences:
        first = sentences[0]
        # Shorten if too long
        if len(first) > 120:
            first = first[:117] + "..."
        return first.lower().rstrip(".")
    return f"the work at {startup_name}"


def _get_shared_tech(profile_skills: list[str], startup_tech: list[str]) -> str:
    """Find common technologies between profile and startup."""
    p_lower = {s.lower() for s in profile_skills}
    matched = [t for t in startup_tech if t.lower() in p_lower]
    if matched:
        return ", ".join(matched[:3])
    if profile_skills:
        return ", ".join(profile_skills[:3])
    return "various technologies"


def _get_project_ref(profile_projects: list[dict], profile_experience: list[dict]) -> str:
    """Get a reference to a relevant project or role."""
    if profile_projects:
        p = profile_projects[0]
        name = p.get("name", "") if isinstance(p, dict) else str(p)
        if name:
            return name
    if profile_experience:
        e = profile_experience[0]
        role = e.get("role", "") if isinstance(e, dict) else str(e)
        company = e.get("company", "") if isinstance(e, dict) else ""
        if role and company:
            return f"my work as {role} at {company}"
        if role:
            return f"my work as {role}"
    return "some recent projects"


def _get_shared_interest(profile_interests: list[str], founder_interests: list[str]) -> str:
    """Find a shared interest between user and founder."""
    if not profile_interests or not founder_interests:
        return "building impactful products"
    p_set = {i.lower() for i in profile_interests}
    for fi in founder_interests:
        if any(word in fi.lower() for word in p_set):
            return fi
    return founder_interests[0] if founder_interests else profile_interests[0] if profile_interests else "technology"


def _get_problem_space(startup_description: str, industry: str) -> str:
    """Extract what problem the startup is solving."""
    # Keyword-based heuristic
    if "customer" in startup_description.lower():
        return "customer experience"
    if "developer" in startup_description.lower():
        return "developer productivity"
    if "payment" in startup_description.lower() or "fintech" in industry.lower():
        return "financial infrastructure"
    if "language" in startup_description.lower() or "india" in startup_description.lower():
        return "AI for India"
    if "ai" in industry.lower() or "ai" in startup_description.lower()[:100]:
        return "AI-powered automation"
    return f"the {industry} problem space"


# ---------------------------------------------------------------------------
# Template-based email generation
# ---------------------------------------------------------------------------

def generate_email_template(
    profile_name: str,
    profile_headline: str,
    profile_skills: list[str],
    profile_experience: list[dict],
    profile_projects: list[dict],
    profile_interests: list[str],
    founder_name: str,
    founder_role: str,
    founder_background: str,
    founder_interests: list[str],
    startup_name: str,
    startup_description: str,
    startup_industry: str,
    startup_tech: list[str],
    match_reasons: list[str],
) -> tuple[str, str]:
    """
    Generate a cold email using templates + actual profile/founder data.
    Returns (subject, body).
    """
    seed = hash(f"{profile_name}{founder_name}{startup_name}") % 100

    specific_detail = _get_specific_detail(startup_description, startup_industry, startup_name)
    shared_tech = _get_shared_tech(profile_skills, startup_tech)
    project_ref = _get_project_ref(profile_projects, profile_experience)
    shared_interest = _get_shared_interest(profile_interests, founder_interests)
    problem_space = _get_problem_space(startup_description, startup_industry)

    # Subject line — specific enough to not look automated
    first_name = profile_name.split()[0] if profile_name else "Engineer"
    founder_first_name = founder_name.split()[0] if founder_name else "Founder"
    subjects = [
        f"{first_name} → interested in what {startup_name} is building",
        f"Quick intro from {first_name} — {startup_industry} background",
        f"{first_name} reaching out re: {startup_name}",
        f"Admiring {startup_name}'s work — from {first_name}",
        f"{founder_first_name}, following {startup_name}'s progress",
    ]
    subject = _pick(subjects, seed)

    # Opening paragraph
    opener = _pick(OPENERS, seed).format(
        startup_name=startup_name,
        specific_detail=specific_detail,
        industry=startup_industry,
    )

    # Connector paragraph
    headline_text = profile_headline or "a software developer"
    connection_stmt = _pick(CONNECTION_TEMPLATES, seed + 1).format(
        shared_tech=shared_tech,
        project_ref=project_ref,
        startup_name=startup_name,
        problem_space=problem_space,
        shared_interest=shared_interest,
    )
    connector = _pick(CONNECTORS, seed + 2).format(
        name=profile_name or "I",
        headline=headline_text,
        connection_statement=connection_stmt,
    )

    # Why this founder specifically — reference their path without being sycophantic
    founder_first = founder_name.split()[0] if founder_name else "you"
    if founder_background:
        bg_sentences = re.split(r"[.!]", founder_background)
        bg_highlight = bg_sentences[0].strip() if bg_sentences else ""
        if bg_highlight and len(bg_highlight) > 20:
            founder_ref = (
                f"I've been researching {startup_name}'s story — "
                f"{bg_highlight.lower().rstrip('.')} stood out to me as a genuinely interesting path."
            )
        else:
            founder_ref = (
                f"I've been following {startup_name}'s progress "
                f"and find what you're building genuinely interesting."
            )
    else:
        founder_ref = f"I've been following {startup_name}'s progress and find the problem you're tackling genuinely interesting."

    # CTA
    cta = _pick(CTAS, seed + 3)
    closing = _pick(CLOSINGS, seed + 4)

    body = (
        f"Hi {founder_first},\n\n"
        f"{opener}\n\n"
        f"{connector}\n\n"
        f"{founder_ref}\n\n"
        f"{cta}\n\n"
        f"{closing}\n"
        f"{profile_name or 'Best'}"
    )

    return subject, body


# ---------------------------------------------------------------------------
# Groq-powered generation (optional)
# ---------------------------------------------------------------------------

def _generate_with_groq(
    groq_api_key: str,
    profile_name: str,
    profile_headline: str,
    profile_skills: list[str],
    profile_summary: str,
    founder_name: str,
    founder_background: str,
    startup_name: str,
    startup_description: str,
    startup_industry: str,
    match_reasons: list[str],
) -> Optional[tuple[str, str]]:
    """Try to generate email using Groq API. Returns None on any failure."""
    try:
        from groq import Groq

        client = Groq(api_key=groq_api_key)

        skills_str = ", ".join(profile_skills[:8]) if profile_skills else "various technical skills"
        reasons_str = "; ".join(match_reasons[:3]) if match_reasons else "shared interests"

        prompt = f"""Write a professional cold email from {profile_name or "a software developer"} to {founder_name},
the founder of {startup_name} ({startup_industry} startup).

Sender profile:
- Name: {profile_name or "the sender"}
- Headline: {profile_headline or "Software Developer"}
- Key skills: {skills_str}
- Background: {profile_summary or "Experienced software developer"}

Recipient:
- Name: {founder_name}
- Startup: {startup_name}
- What they do: {startup_description[:300] if startup_description else "Building technology products"}
- Why relevant: {reasons_str}

Requirements:
- 150-250 words
- Professional but conversational
- Reference specific details about the startup (not generic)
- Include a low-friction CTA (20-min call or similar)
- Do NOT fabricate specific metrics or claims
- Format: First line = subject line starting with "Subject: ", then blank line, then email body starting with "Hi {founder_name.split()[0] if founder_name else 'there'},"

Write the email now:"""

        response = client.chat.completions.create(
            model="llama3-8b-8192",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=600,
            temperature=0.7,
        )

        text = response.choices[0].message.content.strip()

        # Parse subject and body
        lines = text.split("\n")
        subject = ""
        body_lines: list[str] = []
        in_body = False

        for line in lines:
            if line.lower().startswith("subject:"):
                subject = line[8:].strip()
            elif subject and line.strip() == "":
                in_body = True
            elif in_body:
                body_lines.append(line)

        body = "\n".join(body_lines).strip()

        if not subject:
            subject = f"Interested in contributing to {startup_name}"
        if not body or len(body) < 50:
            return None

        return subject, body

    except Exception:
        return None


# ---------------------------------------------------------------------------
# Subject line alternatives
# ---------------------------------------------------------------------------

def get_subject_alternatives(
    profile_name: str,
    founder_name: str,
    startup_name: str,
    startup_industry: str,
    used_subject: str,
) -> list[str]:
    """Return up to 3 subject line alternatives (excluding the one already used)."""
    first_name = profile_name.split()[0] if profile_name else "Engineer"
    founder_first = founder_name.split()[0] if founder_name else "Founder"
    seed = hash(f"{profile_name}{founder_name}{startup_name}") % 100

    all_subjects = [
        f"{first_name} → interested in what {startup_name} is building",
        f"Quick intro from {first_name} — {startup_industry} background",
        f"{first_name} reaching out re: {startup_name}",
        f"Admiring {startup_name}'s work — from {first_name}",
        f"{founder_first}, following {startup_name}'s progress",
        f"Would love to contribute to {startup_name}",
        f"{first_name} — {startup_industry} engineer, curious about {startup_name}",
    ]

    return [s for s in all_subjects if s != used_subject][:3]


# ---------------------------------------------------------------------------
# Follow-up email generator
# ---------------------------------------------------------------------------

def generate_followup_email(
    profile_name: str,
    founder_name: str,
    startup_name: str,
    original_subject: str,
) -> tuple[str, str]:
    """
    Generate a brief 3-4 sentence follow-up email.
    Follow-ups should be shorter and more casual than the original.
    """
    first_name = profile_name.split()[0] if profile_name else "I"
    founder_first = founder_name.split()[0] if founder_name else "there"
    subject = f"Re: {original_subject}"

    # Three styles: neutral circle-back, value-add, polite break-up
    templates = [
        (
            f"Hi {founder_first},\n\n"
            f"Just circling back on my note from last week. I'm still genuinely interested in what "
            f"{startup_name} is building and would love a brief conversation if you have the bandwidth.\n\n"
            f"No pressure if the timing isn't right — happy to reconnect whenever works for you.\n\n"
            f"Thanks,\n{first_name}"
        ),
        (
            f"Hey {founder_first},\n\n"
            f"Following up briefly in case my earlier email got lost in your inbox. "
            f"I know founders get a lot of cold messages, so I'll keep this short — "
            f"I'd genuinely value 15 minutes of your time.\n\n"
            f"If there isn't a fit right now, that's completely fine too — just let me know.\n\n"
            f"Best,\n{first_name}"
        ),
        (
            f"Hi {founder_first},\n\n"
            f"One more note before I stop following up. I remain genuinely interested in "
            f"{startup_name}'s direction, and if there's ever an opportunity to contribute, "
            f"I'd welcome the conversation.\n\n"
            f"This is my last follow-up — no more after this. Either way, I hope {startup_name} "
            f"continues to do well.\n\n"
            f"Thanks for your time,\n{first_name}"
        ),
    ]

    seed = hash(f"{profile_name}{founder_name}") % 3
    body = templates[seed]
    return subject, body


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def generate_email(
    profile_name: str,
    profile_headline: str,
    profile_skills: list[str],
    profile_summary: str,
    profile_experience: list[dict],
    profile_projects: list[dict],
    profile_interests: list[str],
    founder_name: str,
    founder_role: str,
    founder_background: str,
    founder_interests: list[str],
    startup_name: str,
    startup_description: str,
    startup_industry: str,
    startup_tech: list[str],
    match_reasons: list[str],
    groq_api_key: str = "",
) -> tuple[str, str]:
    """
    Generate a cold email. Tries Groq first (if key available), falls back to templates.
    Returns (subject, body).
    """
    # Try Groq if key is set
    if groq_api_key:
        result = _generate_with_groq(
            groq_api_key=groq_api_key,
            profile_name=profile_name,
            profile_headline=profile_headline,
            profile_skills=profile_skills,
            profile_summary=profile_summary,
            founder_name=founder_name,
            founder_background=founder_background,
            startup_name=startup_name,
            startup_description=startup_description,
            startup_industry=startup_industry,
            match_reasons=match_reasons,
        )
        if result:
            return result

    # Template fallback
    return generate_email_template(
        profile_name=profile_name,
        profile_headline=profile_headline,
        profile_skills=profile_skills,
        profile_experience=profile_experience,
        profile_projects=profile_projects,
        profile_interests=profile_interests,
        founder_name=founder_name,
        founder_role=founder_role,
        founder_background=founder_background,
        founder_interests=founder_interests,
        startup_name=startup_name,
        startup_description=startup_description,
        startup_industry=startup_industry,
        startup_tech=startup_tech,
        match_reasons=match_reasons,
    )
