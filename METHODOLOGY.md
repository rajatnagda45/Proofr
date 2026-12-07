# Proofr Cold Email Platform — Methodology Document

> **Author:** Rajat Nagda  
> **Role Applied:** Full-Stack Tech Intern (Founding Engineer Track) — Proofr  
> **Submission Deadline:** Monday, 7 December 2026, 6:00 PM IST  
> **Status:** Submitted

---

## 1. Approach

### The Problem as I Understood It

The assignment asks: build a cold-emailing tool for startup founders, using Mapped as a workflow reference. The real problem being solved is deeper:

**Job seekers targeting startups have no good tool for personalized outreach.** They either blast generic emails (low reply rate) or manually research each founder (not scalable). The gap is a system that (a) knows who is worth reaching out to based on the candidate's profile, (b) generates a cold email that feels personal rather than templated, and (c) tracks follow-ups without becoming a heavyweight CRM.

The constraint that separates this from generic cold-email tools is the focus on **Indian startups** and the requirement to **own your data** — not depend on third-party databases like Apollo or Hunter.

### What I Built

A full-stack cold-emailing platform with:
- **Resume parsing** that extracts structured professional data from PDF/DOCX
- **A curated database of 35 real Indian startups** (AI, DevTools, SaaS, Fintech) with founder information sourced from public records
- **A weighted matching engine** that ranks founders based on profile compatibility
- **A personalized email generator** that uses actual profile-founder overlap (not generic templates)
- **Test-only email sending** (backend-enforced — the app physically cannot send to anyone except the user's own test address)
- **A lightweight CRM** to track outreach status per founder

### How I Went from Minimal Brief to Product

**Step 1 — Identify the user journey.** The brief gives the workflow implicitly: profile → discover → review → email → track. I made this the spine of the navigation.

**Step 2 — Decide what "real" means.** The brief says "a working approach on a real sample matters more than a big database." So I prioritized a small, credible dataset over quantity. Every startup in the database has a source URL.

**Step 3 — Make the AI optional.** The brief says "no API keys needed." I designed every AI feature with a deterministic, template-based fallback that works without any API key. Groq (free tier) can accelerate email generation but is not required.

**Step 4 — Enforce safety at the right layer.** Test-only sending is enforced in the backend route handler, not just in the UI. The backend rejects any recipient that doesn't match the configured `EMAIL_TEST_RECIPIENT` environment variable with a 403.

**Step 5 — Design the matching algorithm before the UI.** The ranking logic determines what the product actually shows users. I designed the weighted scoring model first, then built the UI around explaining it.

---

## 2. Data Sourcing

### How the Database Was Built

I curated 35 Indian startups manually from publicly accessible sources:

| Source | Startups sourced |
|---|---|
| Company official websites | All 35 |
| LinkedIn public profiles | All founders |
| Crunchbase / YC directory | Stage and funding info |
| Public press coverage | Background context |

**Criteria for inclusion:**
1. The startup must be primarily India-headquartered or India-founded
2. At least one founder's public LinkedIn profile must be accessible
3. The startup must be in a domain relevant to engineering graduates (AI, DevTools, SaaS, Fintech, B2B)
4. The company must have a working website

**What I did NOT do:**
- Fabricate any founder name, email, or company detail
- Use any scraper against robots.txt-restricted content
- Guess or invent LinkedIn URLs
- Create fictional companies

### Dataset Composition

| Category | Count |
|---|---|
| AI / Generative AI | 10 |
| Developer Tools | 4 |
| SaaS / B2B Software | 9 |
| Fintech | 8 |
| AI + Voice | 3 |
| Other / Logistics | 1 |

**Total startups:** 35  
**Total founders indexed:** 42  
**Founders with LinkedIn:** 42/42 (100%)  
**Founders with verified email:** 0 (see section 3)  
**Founders with domain-valid email pattern:** 38/42  

### Source Attribution

Every record in the database includes:
- `source_url` — the URL where the founder information was found
- `source_verified` — boolean indicating whether the company website was live and accessible
- `email_status` — one of: `none`, `discovered`, `domain_valid`, `verified`

No record is marked `verified` unless the email was actually confirmed by an SMTP check (which is not done for this dataset — all are `domain_valid` or `discovered`).

---

## 3. Email-Finding Method

### The Methodology

Finding valid founder emails involves a progression of increasing confidence:

**Level 1 — Public disclosure (free, immediate)**
Check the company website's Contact/About/Team page. Many early-stage founders list a business email publicly. This yields roughly 5-15% coverage for startups.

**Level 2 — Pattern inference (free, unverified)**
Most startups use one of a small set of email patterns:
- `firstname@company.com`
- `firstname.lastname@company.com`
- `f.lastname@company.com`
- `firstname@domain.com`

Using the founder's name and the company's primary domain, generate all candidate patterns. Mark these as `unverified` — they are guesses, not facts.

**Level 3 — Domain validation (free)**
Verify that the company domain exists and has a valid MX record using Python's `dns.resolver`:
```python
import dns.resolver
records = dns.resolver.resolve('company.com', 'MX')
```
If MX records exist, email delivery to the domain is at least structurally possible. This upgrades a pattern-inferred email from `unverified` to `domain_valid`. **This does not mean the specific mailbox exists.**

**Level 4 — SMTP verification (free but rate-limited)**
Connect to the mail server and issue a `RCPT TO` command without sending a message. Many servers respond with `250 OK` (mailbox exists) or `550 User unknown`.

**Limitations of SMTP verification:**
- Many large providers (Google Workspace, Microsoft 365) return `250 OK` for all addresses to prevent harvesting — the response is not meaningful
- Many servers block this pattern entirely or return 421 rate-limiting responses
- This method can get your IP flagged as a spam source

For this reason, SMTP verification is worth running but should never be presented as a guarantee. Mark results as `smtp_checked` with a confidence note.

**Level 5 — Paid verification (reliable, not free)**
Services like Hunter.io, NeverBounce, or ZeroBounce combine pattern inference, MX checks, SMTP verification, and proprietary databases. They accept responsibility for the accuracy of their results.

### Cost Per 1,000 Founders

| Approach | Cost | Accuracy | Notes |
|---|---|---|---|
| Manual research (Levels 1-2) | $0 | ~15-20% hit rate | Time cost: ~2 min/founder = 33 hours |
| DNS/MX check (Level 3) | $0 | Verifies domain, not mailbox | Python `dnspython`, free |
| SMTP verification (Level 4) | $0 | 30-50% meaningful signals | Rate limits, many false positives |
| Hunter.io (Level 5) | $49/month (500 searches) → ~$98/1,000 | ~85% accuracy | Most practical paid option |
| NeverBounce | $8/1,000 verifications | ~95% accuracy | Verification only (needs email first) |
| Scraping (LinkedIn/etc) | Violates ToS | High | Not permitted |

**Practical recommendation for 1,000 founders:**
1. Run public research for 10% free coverage
2. Generate patterns for all 1,000 founders: **$0**
3. Run MX validation for all patterns: **$0** (Python script, ~2 hours compute)
4. Buy Hunter.io Starter ($49/month): run 500 lookups for highest-priority targets
5. Use NeverBounce ($8/1,000) to verify the patterns that pass domain check

**Estimated total cost for 1,000 founders:** $57-100 for the initial run, recurring at ~$50-100/month for fresh data.

**Assumptions:**
- 1,000 founders means 1,000 unique individuals at different startups
- Average 2 candidate email patterns per founder
- NeverBounce accepts list upload, so you pay per verified email, not per lookup

### Email Status in the Database

The application tracks five levels for each founder:
| Status | Meaning |
|---|---|
| `none` | No email found, no inference attempted |
| `discovered` | Found publicly disclosed on website or profile |
| `domain_valid` | Pattern inferred, MX record confirmed for domain |
| `verified` | SMTP or third-party verification passed |
| `invalid` | Known invalid (bounce or negative SMTP response) |

---

## 4. Matching and Personalisation

### How Matching Works

The matching engine computes a 0-100 score for each (user profile, founder) pair using a weighted combination of five factors.

```
Overall Match Score =
  skill_score × 0.30
  + industry_score × 0.25
  + experience_score × 0.20
  + tech_stack_score × 0.15
  + interest_score × 0.10
```

**Skill Score (30%)**
Compute the Jaccard similarity between the user's skills list and the startup's known tech stack + the founder's inferred skills from their background:
```python
overlap = len(user_skills ∩ founder_skills) / len(user_skills ∪ founder_skills)
skill_score = overlap × 100
```

**Industry Score (25%)**
Check if any of the user's stated interest areas map to the startup's industry category. Use a keyword expansion map — e.g., "AI" matches "Generative AI", "LLM", "Machine Learning", "NLP".

**Experience Score (20%)**
Compare the user's previous companies and roles to the founder's background. Award points for:
- Shared previous employers
- Comparable role types (engineering, product, data)
- Domain overlap (if user was at a fintech company and founder is in fintech)

**Tech Stack Score (15%)**
Direct overlap between user skills and the startup's explicitly listed tech stack.

**Interest Score (10%)**
Keyword match between user interests and founder's stated interests.

### Why These Weights?

- Skills (30%) is the highest because for an engineering role, technical fit is the most credible reason to reach out
- Industry (25%) is second because founders pay most attention to emails that show genuine domain understanding
- Experience (20%) creates the strongest personal hook in an email
- Tech stack (15%) is separated from general skills because a founder cares deeply about specific tools, not just "knows Python"
- Interest (10%) is the softest signal — a nice-to-have when other scores are equal

### Explainability

Every match returns structured reasons, not a bare number:
```python
[
  "Your FastAPI and Python experience maps directly to their backend stack",
  "You've worked on NLP projects; they're building an NLP platform",
  "Your interest in developer tools aligns with their core product category",
  "Their CTO background (IIT Delhi) overlaps with your academic context"
]
```

These reasons are computed from actual data intersections, not generated generically by an LLM.

### How Emails Are Kept Personal

The email generator:
1. Pulls 2-3 specific match reasons from the matching engine
2. Finds one specific detail about the founder's background (previous company, educational background, notable project)
3. Finds one specific detail about the user's experience or projects that connects to the company's work
4. Uses a template structure but fills every slot with real, specific data

What it refuses to do:
- Mention achievements the user hasn't listed
- Claim shared experiences that don't exist in the data
- Reference founder personal details not in the structured profile
- Generate overly flattering or obviously AI-generated prose

The template structure:
```
[Opening: specific fact about the company/founder]
[Connection: 1 sentence linking user's specific experience/project to the company]
[Value: 1-2 sentences on what the user is working on / interested in]
[Ask: low-friction, specific — a 15-minute call, a question, feedback]
```

---

## 5. Tools and AI Used

### AI Coding Tools
- **Claude Code** (claude.ai/claude-code) — primary agentic coding tool. Used for full-stack scaffolding, component generation, and code review.
- **Cursor** — secondary editor for rapid iteration on individual files

### AI Models
- **Claude Sonnet 4.6** — architecture decisions, complex logic, methodology writing
- **Groq (free tier)** — optional acceleration for email generation using Llama 3 (meta-llama/llama-3-70b-8192). Groq's free tier allows ~14,400 requests/day.

### Free Tools and Libraries
| Tool | Purpose |
|---|---|
| `PyPDF2` | PDF text extraction |
| `python-docx` | DOCX text extraction |
| `dnspython` | MX record validation |
| `smtplib` (stdlib) | Email sending (SMTP) |
| `SQLite` | Database (zero infrastructure) |
| `FastAPI` | Backend framework |
| `Next.js 14` | Frontend framework |
| `Tailwind CSS` | Styling |
| `shadcn/ui` | UI components |
| `Lucide React` | Icons |

### What Was Not Used
- No paid APIs in the core workflow
- No OpenAI, Anthropic, or other paid LLM API required to run the app
- No paid email verification services in the demo dataset
- No proprietary startup data sources

---

## 6. Tech Stack and Architecture

### Architecture Overview

```mermaid
graph TB
    subgraph Frontend ["Frontend (Next.js 14)"]
        UI[Pages & Components]
        AC[API Client]
    end

    subgraph Backend ["Backend (FastAPI)"]
        R[Routers]
        S[Services]
        DB[SQLAlchemy ORM]
    end

    subgraph Storage ["Storage"]
        SQLite[(SQLite DB)]
        Files[/uploads/ directory]
    end

    subgraph External ["External (Optional)"]
        GROQ[Groq API]
        SMTP[Gmail SMTP]
    end

    UI --> AC
    AC --> R
    R --> S
    S --> DB
    DB --> SQLite
    S -->|resume files| Files
    S -.->|if key set| GROQ
    S -.->|if configured| SMTP
```

### Why These Choices?

**SQLite over PostgreSQL:** Zero infrastructure. The app works immediately after `pip install`. For this assignment, SQLite handles all requirements easily. Migration path: swap the connection string — SQLAlchemy abstracts the difference.

**Next.js App Router:** Server Components where possible, Client Components for interactive elements. The App Router's file-based routing makes the structure self-documenting.

**FastAPI over Django:** FastAPI gives async support, automatic OpenAPI docs, and Pydantic validation with less ceremony. The project is small enough that Django's ORM and admin would be overhead.

**SQLAlchemy:** Full ORM with relationship support. Handles the relational data (Profile → OutreachRecord → EmailDraft → Founder → Startup) cleanly.

**No external auth:** Single-user app by design. The assignment doesn't require multi-tenancy. Adding auth would add complexity without value for this evaluation.

### File Structure

```
proofr-cold-email/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, middleware, router registration
│   │   ├── database.py       # SQLAlchemy engine and session
│   │   ├── config.py         # Pydantic settings from env vars
│   │   ├── models/           # SQLAlchemy ORM models
│   │   │   ├── profile.py
│   │   │   ├── startup.py    # Startup + Founder models
│   │   │   └── outreach.py   # EmailDraft + OutreachRecord models
│   │   ├── routers/          # FastAPI route handlers
│   │   │   ├── profile.py
│   │   │   ├── discover.py
│   │   │   ├── email_studio.py
│   │   │   └── outreach.py
│   │   └── services/         # Business logic
│   │       ├── resume_parser.py
│   │       ├── matcher.py
│   │       ├── email_generator.py
│   │       └── email_sender.py
│   ├── data/
│   │   └── seed_startups.py  # 35 real Indian startups
│   ├── uploads/              # Uploaded resume files
│   ├── requirements.txt
│   ├── .env.example
│   └── run.py
└── frontend/
    ├── src/
    │   ├── app/              # Next.js App Router pages
    │   ├── components/       # Reusable UI components
    │   └── lib/              # API client + types
    ├── package.json
    └── next.config.ts
```

---

## 7. Costs

### Development Cost
- All tools used: free or free tier
- Domain: not purchased (hosted locally / free tier)
- APIs: Groq free tier (14,400 req/day), no paid APIs

### Infrastructure Cost to Run (MVP)

| Component | Free Tier Option | Cost |
|---|---|---|
| Backend hosting | Render.com free tier (512MB RAM) | $0 |
| Database | SQLite on render.com disk | $0 |
| Frontend hosting | Vercel hobby plan | $0 |
| Email sending | Gmail SMTP with app password | $0 (500 emails/day) |
| File storage | Local /uploads on render.com | $0 (ephemeral) |
| **Total (MVP)** | | **$0/month** |

**Limitations of free tier:**
- Render.com free instances sleep after 15 minutes of inactivity (cold start ~30 seconds)
- Vercel hobby has 100GB bandwidth/month
- File uploads are lost on Render restart (need to add cloud storage for production)

### Costs at Scale (1,000 active users)

| Component | Service | Cost |
|---|---|---|
| Backend | Render Starter ($7/month) | $7/month |
| Database | Supabase free (500MB) or Neon.tech | $0-25/month |
| File storage | Cloudflare R2 (10GB free) | $0-5/month |
| Frontend | Vercel Pro | $20/month |
| Email (outbound) | Resend.com (3,000/month free) | $0-20/month |
| AI (email gen) | Groq free tier (14,400 req/day) | $0 |
| Email verification | Hunter.io Starter | $49/month |
| **Total (1,000 users)** | | **~$76-121/month** |

### Cost Per 1,000 Founders (Email Discovery)
See Section 3 for detailed breakdown: **$57-100 one-time, ~$50-100/month recurring**

---

## 8. Limitations and Trade-offs

### What Doesn't Work Yet

| Limitation | Why | Trade-off Made |
|---|---|---|
| No real email verification | Requires SMTP or paid service | Show status clearly; don't misrepresent |
| AI email generation requires Groq key | Groq is free but needs signup | Deterministic fallback always works |
| No real-time founder data | Manual curation | 35 high-quality records > 500 fake ones |
| SQLite not production-ready | Zero infra for local MVP | Easy to swap to PostgreSQL |
| No authentication | Single-user by design | Adds complexity without value here |
| Upload files lost on restart | SQLite + local storage | Use cloud storage in production |
| No LinkedIn scraping | Against ToS | Public profile URLs only |
| No SMTP out-of-box | Requires Gmail app password | Full instructions in README |

### What Was Cut

**LinkedIn OAuth login:** Would have been elegant but requires OAuth app approval and adds 2 days of setup. Cut in favor of resume upload.

**Real-time email verification:** SMTP verification at scale gets IPs blacklisted. Decided to implement the methodology documentation instead of running verification against real servers.

**Multi-step sequences:** Follow-up scheduling would need a job queue (Celery/Redis). Cut to keep infrastructure at zero.

**Webhook-based reply detection:** Requires a dedicated email inbox with webhook forwarding (Mailgun/SendGrid). Deferred to future roadmap.

**Full Kanban board:** Built table-first CRM. Kanban is a "nice to have" that takes 2x the time for 10% more usability.

### Honest Assessment of the Dataset

The 35 startups are real companies with real founders. However:
- Founder information was sourced from public LinkedIn profiles and company websites at a point in time — it may be stale
- No founder email is verified (all are `domain_valid` at best)
- Some founders may have moved roles since their public profiles were last updated
- LinkedIn URLs are included but not programmatically verified as currently active

---

## 9. Beyond the Product

### What I Would Add as a Founding Engineer

**1. Outreach Sequence Automation**
Instead of a single email, build multi-touch sequences: Day 0 (intro email) → Day 5 (follow-up with new angle) → Day 10 (break-up email). Each step uses AI to generate a new angle based on what didn't get a reply. This alone could 3-4x response rates.

*Engineering:* Add a `Sequence` model with `SequenceStep` children. A background job (APScheduler or Celery) checks daily for steps due. Requires a dedicated send email address (Resend.com API).

**2. Reply Intelligence**
When a reply comes in, classify it: interested / not interested / needs more info / wrong person. Use a simple classifier (fine-tuned on cold email replies — open source datasets exist). Auto-update the outreach status and suggest next action.

*Engineering:* Inbound email parsing via Mailgun webhooks. Classification with a small local model (Ollama + llama3.2:1b).

**3. Founder Knowledge Graph**
Map relationships between founders, companies, investors, and accelerators. If Founder A was at Company X and Founder B also worked at Company X, that's a warm connection the user might have through their own network.

*Engineering:* Neo4j or a lightweight SQLite graph (node + edge tables). Pre-build the graph from the startup dataset + public data.

**4. Outreach Quality Scoring**
Before the user sends an email, score it: specificity (does it mention a real company fact?), length (not too long, not too short), personalization ratio (what % of the email is specific to this founder?), call-to-action clarity. Show a 0-100 "send quality score" before the user confirms.

*Engineering:* Rule-based scoring (regex patterns for specific mentions, word count checks, CTA detection). No LLM needed.

**5. Opportunity Discovery Feed**
Instead of purely cold outreach, track when target companies post jobs, raise funding, or launch products. These events are the best times to reach out. Surface these as "right moment" nudges in the dashboard.

*Engineering:* RSS feeds for Crunchbase, LinkedIn company pages, and product launch sites (Product Hunt API, free). Daily background job parsing feeds, pushing notifications.

**6. Career Distribution Platform**
The long-term vision: this tool should be more like a "career distribution platform" than a cold email tool. The user's profile + this tool's data can answer: "Which of these 5 startups should I prioritize?" based on a combination of match score, company trajectory, founder responsiveness patterns, and the user's job search goals.

*Engineering:* Add a "Job Opportunity" model that links founders to open roles. Build a priority queue that ranks opportunities by (match score × company momentum × estimated founder responsiveness). This becomes a career intelligence tool, not just an email sender.

### How This Would Scale as a Product

If this were a real product:
1. **Data layer:** Replace manual curation with structured crawling of Crunchbase, LinkedIn company pages (public data), and startup directories. Use an ETL pipeline to keep data fresh weekly.
2. **Multi-user:** Add Clerk.dev or Supabase auth. Each user's profile and outreach is isolated.
3. **Team features:** Share a startup database across a job search cohort. If your friend already emailed a founder, you see that before reaching out.
4. **Network effects:** As more users send emails through the platform, aggregate (anonymized) response rate data. Use this to train a better email quality predictor.

The moat is the data + the workflow, not the email sending. Proprietary response rate data and a curated, trusted database of founders beats generic CRM tools.

---

*This document was written to reflect the actual implementation, not an imagined ideal. Every architectural decision above maps to a real file in the repository.*
