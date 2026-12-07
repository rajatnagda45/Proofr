"""
Resume parser: extracts structured data from PDF and DOCX files.
Uses PyPDF2, python-docx, and regex-based extraction — no paid AI required.
"""
import re
import io
from typing import Optional
from pydantic import BaseModel


# ---------------------------------------------------------------------------
# Large keyword list for skill detection
# ---------------------------------------------------------------------------
TECH_SKILLS = [
    # Languages
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "C", "Go", "Rust",
    "Ruby", "PHP", "Swift", "Kotlin", "Scala", "R", "MATLAB", "Perl", "Shell",
    "Bash", "PowerShell", "SQL", "HTML", "CSS", "Sass", "Less",
    # Frameworks / Libraries
    "React", "Angular", "Vue", "Next.js", "Nuxt", "Svelte", "FastAPI", "Flask",
    "Django", "Spring Boot", "Spring", "Express", "Node.js", "NestJS", "Rails",
    "Laravel", "ASP.NET", ".NET", "PyTorch", "TensorFlow", "Keras", "Scikit-learn",
    "scikit-learn", "NumPy", "Pandas", "Matplotlib", "Seaborn", "OpenCV",
    "LangChain", "LlamaIndex", "Transformers", "HuggingFace", "Hugging Face",
    "NLTK", "SpaCy", "Gensim", "XGBoost", "LightGBM", "CatBoost",
    # Databases
    "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Elasticsearch",
    "Cassandra", "DynamoDB", "Firebase", "Supabase", "Neo4j", "InfluxDB",
    "CockroachDB", "PlanetScale",
    # Cloud / DevOps
    "AWS", "GCP", "Google Cloud", "Azure", "Docker", "Kubernetes", "Terraform",
    "Ansible", "Jenkins", "GitHub Actions", "CircleCI", "GitLab CI", "Helm",
    "Pulumi", "Vercel", "Netlify", "Heroku", "DigitalOcean",
    # Data / ML / AI
    "Machine Learning", "Deep Learning", "NLP", "Computer Vision", "LLM",
    "RAG", "Fine-tuning", "RLHF", "Reinforcement Learning", "Data Science",
    "Data Engineering", "MLOps", "Spark", "Kafka", "Airflow", "dbt",
    "Databricks", "Snowflake", "BigQuery", "Redshift",
    # Tools
    "Git", "GitHub", "GitLab", "Bitbucket", "Jira", "Confluence", "Figma",
    "Notion", "Postman", "Swagger", "GraphQL", "REST", "gRPC", "WebSocket",
    "Linux", "Unix", "macOS", "Windows",
    # Other
    "Microservices", "Serverless", "CI/CD", "Agile", "Scrum", "Kanban",
    "System Design", "API Design", "OAuth", "JWT", "OpenAI", "Anthropic",
    "Groq", "Pinecone", "Weaviate", "Chroma", "FAISS", "Langsmith",
]

SOFT_SKILLS = [
    "Leadership", "Communication", "Team work", "Teamwork", "Problem solving",
    "Critical thinking", "Project management", "Public speaking", "Mentoring",
    "Cross-functional", "Collaboration", "Strategic thinking",
]

ALL_SKILLS = TECH_SKILLS + SOFT_SKILLS


# ---------------------------------------------------------------------------
# Pydantic model for parsed resume output
# ---------------------------------------------------------------------------
class EducationEntry(BaseModel):
    institution: str = ""
    degree: str = ""
    field: str = ""
    year: str = ""


class ExperienceEntry(BaseModel):
    company: str = ""
    role: str = ""
    duration: str = ""
    description: str = ""


class ProjectEntry(BaseModel):
    name: str = ""
    description: str = ""
    tech_used: list[str] = []


class ParsedResume(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    linkedin: str = ""
    github: str = ""
    summary: str = ""
    skills: list[str] = []
    education: list[EducationEntry] = []
    experience: list[ExperienceEntry] = []
    projects: list[ProjectEntry] = []
    interests: list[str] = []
    achievements: list[str] = []
    raw_text: str = ""


# ---------------------------------------------------------------------------
# Text extraction
# ---------------------------------------------------------------------------
def parse_pdf(file_bytes: bytes) -> str:
    """Extract raw text from a PDF file."""
    try:
        import PyPDF2
        reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        pages = []
        for page in reader.pages:
            text = page.extract_text()
            if text:
                pages.append(text)
        return "\n".join(pages)
    except Exception as e:
        raise ValueError(f"Failed to parse PDF: {e}")


def parse_docx(file_bytes: bytes) -> str:
    """Extract raw text from a DOCX file."""
    try:
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        # Also extract from tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        paragraphs.append(cell.text.strip())
        return "\n".join(paragraphs)
    except Exception as e:
        raise ValueError(f"Failed to parse DOCX: {e}")


# ---------------------------------------------------------------------------
# Structured extraction helpers
# ---------------------------------------------------------------------------
def _extract_email(text: str) -> str:
    pattern = r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}"
    match = re.search(pattern, text)
    return match.group(0) if match else ""


def _extract_phone(text: str) -> str:
    pattern = r"(\+91[\-\s]?)?[6-9]\d{9}|(\+1[\-\s]?)?\(?\d{3}\)?[\-\s]?\d{3}[\-\s]?\d{4}"
    match = re.search(pattern, text)
    return match.group(0).strip() if match else ""


def _extract_linkedin(text: str) -> str:
    pattern = r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9\-_%]+"
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(0) if match else ""


def _extract_github(text: str) -> str:
    pattern = r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9\-_]+"
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(0) if match else ""


def _extract_name(text: str) -> str:
    """
    Heuristic: The name is typically the first non-empty line of the resume,
    provided it looks like a proper name (2–4 words, mostly capitalized).
    """
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    for line in lines[:5]:
        # Skip lines that look like headers, emails, phones, URLs
        if re.search(r"[@|/\\\d{4}]", line):
            continue
        if re.search(r"(?i)(resume|curriculum|vitae|objective|summary|profile)", line):
            continue
        words = line.split()
        if 2 <= len(words) <= 5:
            if all(w[0].isupper() for w in words if w):
                return line
    # Fallback: first short line
    for line in lines[:3]:
        if 2 <= len(line.split()) <= 5:
            return line
    return ""


def _split_into_sections(text: str) -> dict[str, str]:
    """
    Split resume text into named sections using common headings.
    Returns dict: section_name -> section_text
    """
    section_patterns = {
        "summary": r"(?i)(summary|objective|profile|about me|professional summary)",
        "skills": r"(?i)(skills|technical skills|core competencies|competencies|expertise|technologies)",
        "education": r"(?i)(education|academic|qualification|degree)",
        "experience": r"(?i)(experience|work experience|employment|work history|professional experience)",
        "projects": r"(?i)(projects|personal projects|academic projects|side projects|portfolio)",
        "interests": r"(?i)(interests|hobbies|activities|extracurricular)",
        "achievements": r"(?i)(achievements|awards|honors|certifications|certificates|accomplishments)",
    }

    # Find section start positions
    lines = text.split("\n")
    section_starts: list[tuple[int, str]] = []

    for i, line in enumerate(lines):
        line_stripped = line.strip()
        if not line_stripped:
            continue
        for section_name, pattern in section_patterns.items():
            # Match if the line IS the heading (short line matching pattern)
            if re.fullmatch(pattern + r"[\s:]*", line_stripped, re.IGNORECASE):
                section_starts.append((i, section_name))
                break

    if not section_starts:
        # Fallback: return everything under "experience"
        return {"experience": text}

    sections: dict[str, str] = {}
    for idx, (line_no, name) in enumerate(section_starts):
        start = line_no + 1
        end = section_starts[idx + 1][0] if idx + 1 < len(section_starts) else len(lines)
        content = "\n".join(lines[start:end]).strip()
        # Merge duplicate section names (keep longest)
        if name in sections:
            if len(content) > len(sections[name]):
                sections[name] = content
        else:
            sections[name] = content

    return sections


def _extract_skills(text: str, skills_section: str = "") -> list[str]:
    """Extract skills from skills section and full text using keyword matching."""
    combined = (skills_section + "\n" + text).lower()
    found = []
    for skill in ALL_SKILLS:
        # Use word-boundary-aware check
        pattern = r"\b" + re.escape(skill.lower()) + r"\b"
        if re.search(pattern, combined):
            found.append(skill)
    # Deduplicate preserving order
    seen = set()
    result = []
    for s in found:
        if s.lower() not in seen:
            seen.add(s.lower())
            result.append(s)
    return result


def _extract_education(education_text: str) -> list[EducationEntry]:
    if not education_text.strip():
        return []

    entries = []
    degree_keywords = r"(?i)(b\.?tech|m\.?tech|b\.?e|m\.?e|b\.?sc|m\.?sc|b\.?a|m\.?a|mba|phd|ph\.?d|bachelor|master|doctorate|b\.?s|m\.?s|associate)"
    year_pattern = r"\b(19|20)\d{2}\b"
    institution_keywords = r"(?i)(university|institute|college|school|iit|iim|iiit|nit|bits)"

    # Split by blank lines or year markers to get candidate entry blocks
    blocks = re.split(r"\n{2,}", education_text)
    if len(blocks) == 1:
        blocks = education_text.split("\n")

    current_entry = None
    for block in blocks:
        block = block.strip()
        if not block:
            continue

        has_degree = bool(re.search(degree_keywords, block))
        has_institution = bool(re.search(institution_keywords, block))
        years = re.findall(year_pattern, block)

        if has_degree or has_institution:
            if current_entry:
                entries.append(current_entry)

            degree_match = re.search(degree_keywords + r"[^\n,]*", block, re.IGNORECASE)
            degree = degree_match.group(0).strip() if degree_match else ""

            # Institution: line that has institution keyword or is a proper noun line
            institution = ""
            for line in block.split("\n"):
                if re.search(institution_keywords, line, re.IGNORECASE):
                    institution = line.strip()
                    break
            if not institution:
                institution = block.split("\n")[0].strip()

            year_str = " - ".join(years) if years else ""
            current_entry = EducationEntry(
                institution=institution,
                degree=degree,
                field="",
                year=year_str,
            )
        elif current_entry and years:
            current_entry.year = " - ".join(years)

    if current_entry:
        entries.append(current_entry)

    return entries[:6]  # Cap at 6


def _extract_experience(experience_text: str) -> list[ExperienceEntry]:
    if not experience_text.strip():
        return []

    entries = []
    year_pattern = r"\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*)?(19|20)\d{2}\b"
    duration_pattern = r"(?i)(" \
        r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}" \
        r"\s*[-–]\s*" \
        r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*(?:\d{4}|present|current|now)" \
        r"|" \
        r"\d{4}\s*[-–]\s*(?:\d{4}|present|current|now)" \
        r")"

    # Split into blocks
    blocks = re.split(r"\n{2,}", experience_text)
    if len(blocks) <= 1:
        # Try splitting by year occurrences
        lines = experience_text.split("\n")
        current_block: list[str] = []
        all_blocks: list[str] = []
        for line in lines:
            if re.search(duration_pattern, line) and current_block:
                all_blocks.append("\n".join(current_block))
                current_block = [line]
            else:
                current_block.append(line)
        if current_block:
            all_blocks.append("\n".join(current_block))
        blocks = all_blocks if all_blocks else [experience_text]

    for block in blocks[:8]:  # Cap at 8 jobs
        block = block.strip()
        if not block or len(block) < 10:
            continue

        lines = [l.strip() for l in block.split("\n") if l.strip()]
        if not lines:
            continue

        # First line often has role | company
        first_line = lines[0]
        role = ""
        company = ""

        # Try "Role at Company" or "Role | Company" or "Role - Company"
        at_match = re.split(r"\s+at\s+|\s*\|\s*|\s+@\s+", first_line, maxsplit=1, flags=re.IGNORECASE)
        if len(at_match) == 2:
            role = at_match[0].strip()
            company = at_match[1].strip()
        elif len(lines) >= 2:
            role = first_line
            company = lines[1] if not re.search(duration_pattern, lines[1]) else ""
        else:
            role = first_line

        # Duration
        duration_match = re.search(duration_pattern, block, re.IGNORECASE)
        duration = duration_match.group(0).strip() if duration_match else ""

        # Description: remaining lines after role/company/duration
        desc_lines = []
        for line in lines[1:]:
            if line == company:
                continue
            if line == duration:
                continue
            if re.search(duration_pattern, line):
                continue
            desc_lines.append(line)
        description = " ".join(desc_lines[:5])

        entries.append(ExperienceEntry(
            company=company[:200],
            role=role[:200],
            duration=duration,
            description=description[:500],
        ))

    return entries


def _extract_projects(projects_text: str) -> list[ProjectEntry]:
    if not projects_text.strip():
        return []

    entries = []
    blocks = re.split(r"\n{2,}", projects_text)
    if len(blocks) <= 1:
        blocks = projects_text.split("\n")

    current_project: Optional[ProjectEntry] = None
    for block in blocks[:10]:
        block = block.strip()
        if not block:
            continue
        lines = [l.strip() for l in block.split("\n") if l.strip()]
        if not lines:
            continue

        name = lines[0]
        description = " ".join(lines[1:3]) if len(lines) > 1 else ""
        tech_used = _extract_skills(block)

        if current_project and name == current_project.name:
            continue

        current_project = ProjectEntry(
            name=name[:200],
            description=description[:500],
            tech_used=tech_used[:10],
        )
        entries.append(current_project)

    return entries[:8]


def _extract_interests(interests_text: str) -> list[str]:
    if not interests_text.strip():
        return []
    # Split by commas, semicolons, newlines, bullets
    items = re.split(r"[,;\n•\-\*]+", interests_text)
    result = [i.strip() for i in items if i.strip() and len(i.strip()) > 2]
    return result[:15]


def _extract_achievements(achievements_text: str) -> list[str]:
    if not achievements_text.strip():
        return []
    lines = [l.strip() for l in re.split(r"[\n•\-\*]+", achievements_text) if l.strip()]
    result = [l for l in lines if len(l) > 5]
    return result[:10]


def _extract_summary(summary_text: str, full_text: str) -> str:
    if summary_text.strip():
        # Return first 500 chars of summary section
        return summary_text.strip()[:500]
    # Fallback: look for objective/summary-style paragraph in first 20 lines
    lines = full_text.split("\n")
    for i, line in enumerate(lines[:20]):
        if re.search(r"(?i)(objective|summary|profile)", line):
            # Collect next non-blank lines
            summary_lines = []
            for j in range(i + 1, min(i + 6, len(lines))):
                if lines[j].strip():
                    summary_lines.append(lines[j].strip())
                else:
                    break
            if summary_lines:
                return " ".join(summary_lines)
    return ""


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------
def extract_profile_data(text: str) -> ParsedResume:
    """Parse raw resume text into structured ParsedResume."""
    sections = _split_into_sections(text)

    name = _extract_name(text)
    email = _extract_email(text)
    phone = _extract_phone(text)
    linkedin = _extract_linkedin(text)
    github = _extract_github(text)
    summary = _extract_summary(sections.get("summary", ""), text)
    skills = _extract_skills(text, sections.get("skills", ""))
    education = _extract_education(sections.get("education", ""))
    experience = _extract_experience(sections.get("experience", ""))
    projects = _extract_projects(sections.get("projects", ""))
    interests = _extract_interests(sections.get("interests", ""))
    achievements = _extract_achievements(sections.get("achievements", ""))

    return ParsedResume(
        name=name,
        email=email,
        phone=phone,
        linkedin=linkedin,
        github=github,
        summary=summary,
        skills=skills,
        education=education,
        experience=experience,
        projects=projects,
        interests=interests,
        achievements=achievements,
        raw_text=text,
    )


def parse_resume_file(file_bytes: bytes, filename: str) -> ParsedResume:
    """High-level entry point: detect file type, extract text, parse."""
    fname_lower = filename.lower()
    if fname_lower.endswith(".pdf"):
        text = parse_pdf(file_bytes)
    elif fname_lower.endswith(".docx"):
        text = parse_docx(file_bytes)
    else:
        raise ValueError(f"Unsupported file type: {filename}. Only PDF and DOCX are supported.")

    return extract_profile_data(text)
