# Proofr — Cold Email Platform for Indian Startup Founders

A production-quality cold-emailing platform for discovering and reaching out to startup founders in India. Built for the Proofr Founding Full-Stack Tech Internship assignment.

---

## What It Does

1. **Upload your resume** — PDF or DOCX. The platform extracts skills, experience, education, projects, and interests.
2. **Discover founders** — Browse 35+ real Indian startups across AI, DevTools, SaaS, and Fintech. Each founder is ranked by how well they match your profile.
3. **Understand why** — Every recommendation explains the specific reasons it's relevant to you.
4. **Generate personalized emails** — Cold emails built from genuine commonalities between your background and the founder's company.
5. **Review and edit** — Full editor before anything is sent.
6. **Send a test email** — Only to your own address (enforced server-side).
7. **Track outreach** — CRM with status tracking per founder.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic v2, SQLAlchemy |
| Database | SQLite (zero infrastructure) |
| Resume Parsing | PyPDF2, python-docx |
| AI (optional) | Groq free tier (Llama 3.3-70B) — has deterministic fallback |
| Email Sending | SMTP (Gmail) — test-only, server-enforced |

---

## Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- npm or yarn

### 1. Clone and install

```bash
git clone <repo-url>
cd proofr-cold-email
```

### 2. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**Configure environment:**
```bash
cp .env.example .env
```

Edit `.env`:
```env
# Required
EMAIL_TEST_RECIPIENT=your_own_email@gmail.com

# Optional: AI-powered email generation (free tier at console.groq.com)
GROQ_API_KEY=your_groq_api_key

# Optional: SMTP email sending
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_gmail@gmail.com
SMTP_PASSWORD=your_gmail_app_password  # Not your regular password
```

> **Gmail app password:** Go to Google Account → Security → 2-Step Verification → App passwords. Generate one for "Mail".

**Start the backend:**
```bash
python run.py
```

Backend runs at http://localhost:8000. API docs at http://localhost:8000/docs.

**Seed the database:**
```bash
python -m data.seed_startups
```

Or hit the seed endpoint: `POST http://localhost:8000/api/seed`

### 3. Frontend setup

```bash
cd frontend
npm install
```

**Configure environment:**
```bash
# Optional — defaults to http://localhost:8000
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
```

**Start the frontend:**
```bash
npm run dev
```

Frontend runs at http://localhost:3000.

---

## Application Walkthrough

### Step 1 — Upload Resume
Go to **My Profile** and upload your PDF or DOCX resume. The parser extracts:
- Name and contact
- Skills (matched against a 200+ keyword library)
- Education history
- Work experience
- Projects
- Interests

Review and edit the extracted data. The profile completeness bar guides you.

### Step 2 — Discover Founders
Go to **Discover**. If your profile has skills, you'll see ranked founder cards with:
- Match score (0–100)
- Specific reasons why each founder is relevant
- Company information and stage
- Email status indicator

Filter by industry or company stage.

### Step 3 — Generate Email
Click "Generate Email" on any founder card. The system:
1. Finds specific overlaps between your profile and the founder's background
2. Generates a personalized 150-250 word email
3. Shows you exactly what context was used

Edit the email freely in the editor.

### Step 4 — Send Test Email
Click "Send Test". You'll be shown a dialog:
> "This email will be sent to your@email.com only. It will never be sent to the founder."

Confirm, and a test email arrives at your own address.

> **Safety:** The backend rejects any recipient that isn't the configured `EMAIL_TEST_RECIPIENT`. This check happens in the route handler, not the frontend.

### Step 5 — Track Outreach
Go to **Outreach CRM**. Update status as you progress:
Discovered → Drafted → Sent → Followed Up → Replied → Interested / Not Interested

Add notes per founder.

---

## Database

### Startup Dataset

34 real Indian startups with source attribution:

| Company | Industry | Stage |
|---|---|---|
| Sarvam AI | AI / GenAI | Series A |
| Krutrim | AI / GenAI | Series A |
| Yellow.ai | AI / Conversational | Series D |
| Hasura | Developer Tools | Series C |
| Composio | AI / DevTools | Seed (YC) |
| Murf.ai | AI / Voice | Series A |
| Observe.AI | AI / SaaS | Series C |
| Chargebee | SaaS / Fintech | Series G |
| Razorpay | Fintech | Series F |
| Cashfree | Fintech | Series B |
| CleverTap | SaaS / MarTech | Series D |
| MoEngage | SaaS / MarTech | Series E |
| Freshworks | SaaS / CRM | Public (NASDAQ) |
| Zerodha | Fintech | Profitable |
| CRED | Fintech / Consumer | Series F |
| Smallcase | Fintech / Investing | Series C |
| Fi.money | Fintech / Neobank | Series C |
| WebEngage | SaaS / MarTech | Series B |
| LeadSquared | SaaS / CRM | Series B |
| Haptik | AI / Conversational | Acquired (Jio) |
| InVideo | AI / Video | Series A |
| Exotel | SaaS / Comms | Series D |
| Lyzr.ai | AI / Agents | Seed (YC) |
| Rephrase.ai | AI / Video | Series A |
| Mad Street Den | AI / Retail | Series B |
| Porter | Logistics | Series E |
| Wingify (VWO) | SaaS / Analytics | Profitable |
| Instamojo | Fintech / Commerce | Series B |
| Dukaan | SaaS / Commerce | Series A |
| BrowserStack | Developer Tools | Series B |
| Sprinklr | SaaS / CX | Public (NYSE) |
| Vernacular.ai | AI / Voice | Series A |
| Salesken.ai | AI / Sales | Series A |
| Nira Finance | Fintech / Lending | Series B |
| Artivatic.ai | AI / BFSI | Series A |

**Total founders indexed:** 38  
**Source attribution:** Every record has a `source_url`  
**Verification status:** 36 `domain_valid`, 2 `discovered` — no fabricated email addresses  
**Verified mailboxes:** 0 (SMTP verification requires paid tooling — documented in EMAIL_DISCOVERY.md)

### Email Discovery Approach
See [EMAIL_DISCOVERY.md](./EMAIL_DISCOVERY.md) for a live sample run on 5 real startup domains with actual DNS/MX results.  
See [METHODOLOGY.md](./METHODOLOGY.md) Section 3 for the full methodology and cost analysis.

---

## Matching Engine

**Weights:**
```
Skills compatibility:    30%
Industry alignment:      25%
Experience relevance:    20%
Tech stack alignment:    15%
Interest alignment:      10%
```

**Score range on a typical ML/AI profile:** 12–75 (63-point spread across 38 founders)  
**Differentiation design:** Industry scoring uses domain-specific keywords only (not generic languages like Python that inflate every score). Generic verbs ("built", "worked") are excluded from experience reasons so only domain-meaningful context appears.

Each match returns specific, structured reasons — not generic AI text.

---

## Safety

**Test-only email restriction is enforced server-side:**

```python
# backend/app/services/email_sender.py
if to_email != settings.email_test_recipient:
    raise HTTPException(
        status_code=403,
        detail=f"Test emails can only be sent to {settings.email_test_recipient}. "
               "This restriction is enforced server-side."
    )
```

The frontend shows a warning dialog before sending. The backend refuses any other recipient with HTTP 403.

---

## AI and Costs

**AI is optional.** The app works fully without any API key using template-based email generation.

**With Groq (free):** Sign up at console.groq.com. Free tier: 14,400 requests/day. Set `GROQ_API_KEY` in `.env`.

**Infrastructure cost to run:** $0 (SQLite + localhost)  
**Infrastructure cost on free hosting:** $0 (Render.com + Vercel free tiers)  
**Groq AI usage:** $0 (free tier)  
**Email verification at scale:** $57-100/1,000 founders (see methodology)

---

## Development

```bash
# Backend tests
cd backend
pytest tests/ -v

# Backend with auto-reload
python run.py

# Frontend
cd frontend
npm run dev

# Reset database and reseed
cd backend
rm -f proofr.db
python run.py &  # starts server, creates DB
python -m data.seed_startups
```

---

## Running Tests

```bash
cd backend
source venv/bin/activate
pytest tests/ -v
```

**80 tests across 3 test files:**
- `test_matcher.py` — Unit tests for all 5 scoring dimensions and the main compute function
- `test_email_generator.py` — Tests for template generation, placeholder safety, edge cases
- `test_resume_parser.py` — Tests for skill extraction, name/email detection, field completeness
- `test_api_integration.py` — End-to-end API tests for all 22 endpoints, using an isolated test database

---

## Deployment

### Render.com (Backend)

A `render.yaml` is included in the repository root. For manual setup:

1. Create a new Web Service, connect the repository
2. **Root directory:** `backend`
3. **Build command:** `pip install -r requirements.txt`
4. **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. **Environment variables** (in Render dashboard):
   - `FRONTEND_URL` → your Vercel URL (e.g. `https://proofr.vercel.app`)
   - `EMAIL_TEST_RECIPIENT` → your email address
   - `GROQ_API_KEY` → optional

> **Cold start note:** Render free tier sleeps after 15 min of inactivity. The first request after sleep takes ~30 seconds. This is a Render infrastructure limitation, not a backend bug.

### Vercel (Frontend)

1. Import the repository in Vercel
2. **Root directory:** `frontend`
3. **Environment variable:** `NEXT_PUBLIC_API_URL` → your Render backend URL
4. Click Deploy

After both are live:
1. Visit your frontend URL
2. Click **Seed Database** on the Dashboard (or `POST /api/seed` via curl) to load the 34 startups
3. Upload a resume and start the workflow

---

## Methodology

See [METHODOLOGY.md](./METHODOLOGY.md) for the complete writeup covering:
- Approach and product decisions
- Data sourcing methodology
- Email discovery and verification
- Matching algorithm design
- Tools and AI used
- Architecture
- Costs at scale
- Limitations and trade-offs
- Beyond the product (roadmap)

---

## Submission

Built for the **Proofr Founding Full-Stack Tech Internship** assignment.  
**Deadline:** Monday, 7 December 2026, 6:00 PM IST  
**Submitted via:** https://tally.so/r/KplXXz

---

*This is not production software for real cold email campaigns. It is an engineering assignment demonstrating the ability to take an ambiguous product brief, understand the business problem, make sound technical decisions, and ship a working product.*
