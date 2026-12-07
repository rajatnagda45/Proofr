# Proofr — Cold Email Platform for Indian Startup Founders

A full-stack cold-emailing platform for job seekers targeting Indian startups. It ranks founders against your profile, drafts personalized emails from real profile-to-founder overlap, tracks outreach, and generates follow-up sequences — with zero paid APIs and $0/month infrastructure.

## Live Demo

| | URL |
|---|---|
| **Frontend** | https://frontend-brown-sigma-50.vercel.app |
| **Backend API** | https://proofr-backend.onrender.com |
| **API Docs** | https://proofr-backend.onrender.com/docs |

> The backend runs on Render's free tier and sleeps after 15 minutes of inactivity. The first request after sleep takes ~30 seconds — the dashboard shows a "waking up" indicator and retries automatically.

---

## Features

| Feature | Description |
|---|---|
| Resume parsing | Extracts skills, experience, education, projects and interests from PDF or DOCX |
| Curated startup database | 35 real Indian startups (AI, DevTools, SaaS, Fintech) sourced from public records |
| Weighted matching engine | Ranks founders by profile compatibility and explains every score |
| Personalized email generator | Writes from actual profile-to-founder overlap, not generic templates |
| Subject line alternatives | 3 swappable subject options per generated email |
| Email quality score | Live 0–100 score with breakdown: length, specificity, CTA clarity, conciseness |
| Follow-up sequences | Generate a follow-up email from any sent draft with one click |
| Test-only sending | Backend-enforced: the app cannot send to anyone except your own test address |
| Lightweight CRM | Track outreach status and notes per founder |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy |
| Database | SQLite (zero infrastructure) |
| Resume parsing | PyPDF2, python-docx |
| AI (optional) | Groq free tier (Llama 3.3-70B) — deterministic fallback works without any key |
| Email sending | SMTP (Gmail) — test-only, server-enforced |
| Hosting | Render.com (backend) + Vercel (frontend) — both free tier |

---

## Setup

### Prerequisites
- Python 3.11+
- Node.js 18+

### 1. Clone

```bash
git clone https://github.com/rajatnagda45/Proofr.git
cd Proofr
```

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env`:

```env
# Required
EMAIL_TEST_RECIPIENT=your_own_email@gmail.com

# Optional: AI-powered email generation (free at console.groq.com)
GROQ_API_KEY=your_groq_api_key

# Optional: SMTP email sending
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_gmail@gmail.com
SMTP_PASSWORD=your_gmail_app_password
```

> **Gmail app password:** Google Account → Security → 2-Step Verification → App passwords → generate one for "Mail".

```bash
python run.py          # starts on http://localhost:8000
```

Then seed the database:
```bash
python -m data.seed_startups
# or: POST http://localhost:8000/api/seed
```

### 3. Frontend

```bash
cd frontend
npm install
# Optional — defaults to http://localhost:8000
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
npm run dev            # starts on http://localhost:3000
```

---

## User Journey

### 1 — Upload Resume
Go to **My Profile** and upload a PDF or DOCX. The parser extracts name, skills, education, work experience, projects, and interests. Review and edit anything before continuing.

### 2 — Discover Founders
Go to **Discover**. With a profile, every founder card shows:
- Match score (0–100) with specific reasons
- Company info, industry, stage
- Email status indicator

Top 3 picks are highlighted. Filter by industry or stage.

### 3 — Generate Email
Click **Generate Email** on any founder card. The system:
1. Finds specific overlaps between your profile and the founder's background
2. Generates a personalized 150–250 word email
3. Suggests 3 subject line alternatives — click any to swap
4. Shows a live quality score (0–100) with breakdown

Edit the email freely in the editor.

### 4 — Send Test
Click **Send Test**. The dialog shows:
> "This email will be sent to your@email.com only. It will never be sent to the founder."

The backend enforces this — any other recipient gets HTTP 403.

### 5 — Track and Follow Up
Go to **Outreach CRM**. Update status as you progress. Click **Follow-up →** on any sent draft to generate a follow-up email and open it in the editor.

---

## Startup Database

35 real Indian startups, 38 founders, all sourced from public records:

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

**Source attribution:** Every record has a `source_url`. See [EMAIL_DISCOVERY.md](./EMAIL_DISCOVERY.md) for the live DNS/MX methodology run on 5 real domains.

---

## Matching Engine

```
Skills compatibility:    30%
Industry alignment:      25%
Experience relevance:    20%
Tech stack alignment:    15%
Interest alignment:      10%
```

Industry scoring uses a keyword expansion map (`"AI"` matches `"Generative AI"`, `"LLM"`, `"NLP"`) and excludes generic languages from industry scoring to prevent score inflation. Every score comes with structured reasons computed from actual data intersections.

**Typical score range on an ML/AI profile:** 12–75 across 38 founders (63-point spread).

---

## Email Quality Scoring

Every generated email receives a live 0–100 quality score:

| Dimension | Points | Criteria |
|---|---|---|
| Length | 25 | Ideal 120–220 words |
| Specificity | 25 | Mentions founder name + company name |
| Clear ask | 25 | Contains a specific call to action |
| Conciseness | 15 | Under 200 words |
| Closing | 10 | Professional sign-off present |

Expand the breakdown panel in the Email Studio to see per-dimension scores.

---

## Safety

Test-only sending is enforced in the backend route handler, not just the UI:

```python
# backend/app/services/email_sender.py
if to_email != settings.email_test_recipient:
    raise HTTPException(
        status_code=403,
        detail=f"Test emails can only be sent to {settings.email_test_recipient}."
    )
```

A modified client cannot bypass this — the backend rejects any other recipient with HTTP 403.

---

## Tests

```bash
cd backend
source venv/bin/activate
pytest tests/ -v
```

80+ tests across 4 files:
- `test_matcher.py` — all 5 scoring dimensions
- `test_email_generator.py` — template generation, placeholder safety, edge cases
- `test_resume_parser.py` — skill extraction, name/email detection
- `test_api_integration.py` — end-to-end tests for all API endpoints using an isolated test database

---

## Deployment

### Backend (Render.com)

Live at: **https://proofr-backend.onrender.com** | API docs: **https://proofr-backend.onrender.com/docs**

A `render.yaml` is included for one-click deploy. For manual setup:

1. New Web Service → connect repo
2. **Root directory:** `backend`
3. **Build command:** `pip install -r requirements.txt`
4. **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. **Environment variables:** `FRONTEND_URL`, `EMAIL_TEST_RECIPIENT`, `GROQ_API_KEY` (optional)

> **Cold start:** Render free tier sleeps after 15 min of inactivity (~30s wake time). The dashboard auto-retries and shows a "waking up" indicator.

### Frontend (Vercel)

1. Import repo → set **Root directory** to `frontend`
2. **Environment variable:** `NEXT_PUBLIC_API_URL` → your Render backend URL
3. Deploy
4. Visit the frontend → Dashboard → **Seed Database** to load the 35 startups

---

## Costs

**MVP:** $0/month (Render free + Vercel hobby + SQLite + Gmail SMTP)

**At 1,000 users:** ~$76–121/month (Render Starter $7 + Vercel Pro $20 + Supabase + Hunter.io)

**Email discovery for 1,000 founders:** $57–100 one-time (DNS/MX free, Hunter.io $49/month for verification)
