"""
Integration tests for all API endpoints.

Fixtures (client, seeded_client) are defined in conftest.py which sets
DATABASE_URL to a file-based test database before any imports, ensuring
seed_all() and the DI layer write to the same database.
"""
import pytest


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

def test_health_check(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# ---------------------------------------------------------------------------
# Profile: create, read, update
# ---------------------------------------------------------------------------

def test_profile_create(client):
    r = client.post("/api/profile/create", json={
        "name": "Test User",
        "email": "test@example.com",
        "headline": "Full-Stack Engineer",
        "skills": ["Python", "React", "FastAPI"],
        "interests": ["machine learning", "open source"],
    })
    assert r.status_code in (200, 201)
    data = r.json()
    assert data["name"] == "Test User"
    assert "Python" in data["skills"]


def test_profile_get_latest(client):
    r = client.get("/api/profile")
    assert r.status_code == 200
    data = r.json()
    assert "name" in data
    assert "skills" in data


def test_profile_update(client):
    # Create a profile first
    create_r = client.post("/api/profile/create", json={
        "name": "Update Test",
        "email": "update@example.com",
        "skills": ["Python"],
    })
    profile_id = create_r.json()["id"]

    r = client.put(f"/api/profile/{profile_id}", json={
        "name": "Updated Name",
        "skills": ["Python", "TypeScript", "Docker"],
    })
    assert r.status_code == 200
    data = r.json()
    assert data["name"] == "Updated Name"
    assert "TypeScript" in data["skills"]


def test_profile_update_nonexistent_returns_404(client):
    r = client.put("/api/profile/99999", json={"name": "Ghost"})
    assert r.status_code == 404


def test_profile_completeness_increases_with_more_data(client):
    r1 = client.post("/api/profile/create", json={"name": "Min Profile"})
    score1 = r1.json()["profile_completeness"]

    profile_id = r1.json()["id"]
    r2 = client.put(f"/api/profile/{profile_id}", json={
        "email": "min@test.com",
        "headline": "Engineer",
        "summary": "CS student",
        "skills": ["Python", "React"],
        "education": [{"institution": "IIT", "degree": "B.Tech", "year": "2024"}],
        "experience": [{"role": "Intern", "company": "Corp", "description": "Built things"}],
    })
    score2 = r2.json()["profile_completeness"]
    assert score2 > score1


# ---------------------------------------------------------------------------
# Discover: founder listing and scoring
# ---------------------------------------------------------------------------

def test_discover_founders_returns_list(seeded_client):
    r = seeded_client.get("/api/discover/founders")
    assert r.status_code == 200
    data = r.json()
    assert "results" in data
    assert "total" in data
    assert data["total"] >= 30


def test_discover_founders_pagination(seeded_client):
    r = seeded_client.get("/api/discover/founders?limit=5&offset=0")
    assert r.status_code == 200
    assert len(r.json()["results"]) == 5


def test_discover_founders_has_required_fields(seeded_client):
    r = seeded_client.get("/api/discover/founders?limit=3")
    for founder in r.json()["results"]:
        assert "founder_id" in founder
        assert "founder_name" in founder
        assert "startup_name" in founder
        assert "match_score" in founder
        assert "match_reasons" in founder
        assert isinstance(founder["match_score"], int)
        assert isinstance(founder["match_reasons"], list)


def test_discover_founders_match_scores_are_valid_range(seeded_client):
    r = seeded_client.get("/api/discover/founders?limit=50")
    scores = [f["match_score"] for f in r.json()["results"]]
    assert all(5 <= s <= 100 for s in scores), f"Scores out of range: {scores}"


def test_discover_founders_sorted_by_score_descending(seeded_client):
    r = seeded_client.get("/api/discover/founders?limit=38")
    scores = [f["match_score"] for f in r.json()["results"]]
    assert scores == sorted(scores, reverse=True)


def test_discover_founders_search_filter(seeded_client):
    r = seeded_client.get("/api/discover/founders?search=sarvam")
    data = r.json()
    assert data["total"] >= 1
    names = [f["startup_name"].lower() for f in data["results"]]
    assert any("sarvam" in n for n in names)


def test_discover_founders_industry_filter(seeded_client):
    r = seeded_client.get("/api/discover/founders?industry=Fintech")
    data = r.json()
    for f in data["results"]:
        assert "fintech" in f["startup_industry"].lower()


def test_get_single_founder(seeded_client):
    # First get any founder id
    list_r = seeded_client.get("/api/discover/founders?limit=1")
    founder_id = list_r.json()["results"][0]["founder_id"]

    r = seeded_client.get(f"/api/founders/{founder_id}")
    assert r.status_code == 200
    assert r.json()["founder_id"] == founder_id


def test_get_nonexistent_founder_returns_404(seeded_client):
    r = seeded_client.get("/api/founders/99999")
    assert r.status_code == 404


# ---------------------------------------------------------------------------
# Email: generate, list, update
# ---------------------------------------------------------------------------

def test_email_generate_creates_draft(seeded_client):
    # Need a profile and a founder
    profile_r = seeded_client.post("/api/profile/create", json={
        "name": "Email Test User",
        "email": "emailtest@example.com",
        "skills": ["Python", "PyTorch", "FastAPI"],
        "interests": ["machine learning"],
    })
    profile_id = profile_r.json()["id"]

    founders_r = seeded_client.get("/api/discover/founders?limit=1")
    founder_id = founders_r.json()["results"][0]["founder_id"]

    r = seeded_client.post("/api/email/generate", json={
        "founder_id": founder_id,
        "profile_id": profile_id,
    })
    assert r.status_code == 200
    data = r.json()
    assert "draft" in data
    assert "match_score" in data
    assert "match_reasons" in data
    assert "generation_method" in data
    draft = data["draft"]
    assert draft["subject"]
    assert draft["body"]
    assert draft["status"] == "draft"


def test_email_generate_body_has_no_placeholders(seeded_client):
    import re
    profile_r = seeded_client.post("/api/profile/create", json={
        "name": "Placeholder Test",
        "email": "ph@example.com",
        "skills": ["Python", "React"],
    })
    profile_id = profile_r.json()["id"]

    founders_r = seeded_client.get("/api/discover/founders?limit=1")
    founder_id = founders_r.json()["results"][0]["founder_id"]

    r = seeded_client.post("/api/email/generate", json={
        "founder_id": founder_id,
        "profile_id": profile_id,
    })
    body = r.json()["draft"]["body"]
    placeholders = re.findall(r"\{[a-z_]+\}", body)
    assert placeholders == [], f"Unresolved placeholders: {placeholders}"


def test_email_draft_persists_in_list(seeded_client):
    r = seeded_client.get("/api/email/drafts")
    assert r.status_code == 200
    data = r.json()
    assert "drafts" in data
    assert "total" in data
    assert data["total"] >= 1


def test_email_update_draft(seeded_client):
    drafts_r = seeded_client.get("/api/email/drafts")
    draft_id = drafts_r.json()["drafts"][0]["id"]

    r = seeded_client.put(f"/api/email/{draft_id}", json={
        "subject": "Updated subject line",
    })
    assert r.status_code == 200
    assert r.json()["subject"] == "Updated subject line"


def test_email_update_invalid_status(seeded_client):
    drafts_r = seeded_client.get("/api/email/drafts")
    draft_id = drafts_r.json()["drafts"][0]["id"]

    r = seeded_client.put(f"/api/email/{draft_id}", json={"status": "INVALID_STATUS"})
    assert r.status_code == 400


# ---------------------------------------------------------------------------
# Email: test-only sending safety enforcement
# ---------------------------------------------------------------------------

def test_send_test_email_blocked_without_config(seeded_client):
    """
    Without EMAIL_TEST_RECIPIENT configured, any send attempt must be blocked or
    return a mock-success. It must NOT send to arbitrary addresses.
    """
    drafts_r = seeded_client.get("/api/email/drafts")
    draft_id = drafts_r.json()["drafts"][0]["id"]

    r = seeded_client.post(f"/api/email/{draft_id}/send-test", json={
        "test_email": "attacker@evil.com",
    })
    # Either blocked (403/400) or mock-success — never silently sends to real address.
    # Backend without SMTP config returns mock success; with wrong recipient returns 403.
    assert r.status_code in (200, 403, 400)
    if r.status_code == 200:
        response_data = r.json()
        # Mock success must be clearly labeled
        assert "mock" in str(response_data).lower() or "note" in str(response_data).lower() or "smtp" in str(response_data).lower()


def test_send_test_email_to_real_founder_blocked(seeded_client):
    """
    Sending to a real founder's email must be blocked (403) when
    EMAIL_TEST_RECIPIENT is set to something different.
    This test verifies the backend enforces the restriction, not just the frontend.
    """
    from app.services.email_sender import send_test_email
    from fastapi import HTTPException

    with pytest.raises(HTTPException) as exc_info:
        send_test_email(
            to_email="pratyush@sarvam.ai",
            subject="Test",
            body="Test body",
            smtp_host="smtp.gmail.com",
            smtp_port=587,
            smtp_user="user@gmail.com",
            smtp_password="password",
            email_test_recipient="mytest@example.com",
        )
    assert exc_info.value.status_code == 403
    assert "mytest@example.com" in exc_info.value.detail


# ---------------------------------------------------------------------------
# CRM: outreach records
# ---------------------------------------------------------------------------

def test_outreach_create(seeded_client):
    profile_r = seeded_client.post("/api/profile/create", json={
        "name": "CRM Test User",
        "email": "crm@example.com",
        "skills": ["Python"],
    })
    profile_id = profile_r.json()["id"]

    founders_r = seeded_client.get("/api/discover/founders?limit=5")
    # Use the 5th founder to avoid conflicts with other tests
    founder_id = founders_r.json()["results"][4]["founder_id"]

    r = seeded_client.post("/api/outreach", json={
        "profile_id": profile_id,
        "founder_id": founder_id,
        "status": "discovered",
        "notes": "Interested in this founder",
    })
    assert r.status_code == 201
    data = r.json()
    assert data["profile_id"] == profile_id
    assert data["founder_id"] == founder_id
    assert data["status"] == "discovered"


def test_outreach_status_update(seeded_client):
    # Get an existing record
    r_list = seeded_client.get("/api/outreach")
    if r_list.json()["total"] == 0:
        pytest.skip("No outreach records to update")

    record_id = r_list.json()["records"][0]["id"]

    r = seeded_client.put(f"/api/outreach/{record_id}", json={
        "status": "drafted",
        "notes": "Email drafted and reviewed",
    })
    assert r.status_code == 200
    assert r.json()["status"] == "drafted"


def test_outreach_invalid_status_rejected(seeded_client):
    r_list = seeded_client.get("/api/outreach")
    if r_list.json()["total"] == 0:
        pytest.skip("No outreach records")

    record_id = r_list.json()["records"][0]["id"]
    r = seeded_client.put(f"/api/outreach/{record_id}", json={"status": "FAKE_STATUS"})
    assert r.status_code == 400


def test_outreach_duplicate_active_blocked(seeded_client):
    """Creating a second active outreach record for same profile+founder must return 409."""
    profile_r = seeded_client.post("/api/profile/create", json={
        "name": "Dupe Test",
        "email": "dupe@example.com",
    })
    profile_id = profile_r.json()["id"]

    founders_r = seeded_client.get("/api/discover/founders?limit=10")
    founder_id = founders_r.json()["results"][9]["founder_id"]

    seeded_client.post("/api/outreach", json={
        "profile_id": profile_id,
        "founder_id": founder_id,
        "status": "discovered",
    })

    r2 = seeded_client.post("/api/outreach", json={
        "profile_id": profile_id,
        "founder_id": founder_id,
        "status": "discovered",
    })
    assert r2.status_code == 409


def test_outreach_all_valid_statuses_accepted(seeded_client):
    valid_statuses = ["discovered", "drafted", "sent_test", "followed_up",
                      "replied", "interested", "not_interested", "archived"]

    r_list = seeded_client.get("/api/outreach")
    if r_list.json()["total"] == 0:
        pytest.skip("No outreach records")

    record_id = r_list.json()["records"][0]["id"]
    for status in valid_statuses:
        r = seeded_client.put(f"/api/outreach/{record_id}", json={"status": status})
        assert r.status_code == 200, f"Failed for status: {status}"


# ---------------------------------------------------------------------------
# Dashboard stats
# ---------------------------------------------------------------------------

def test_dashboard_stats_returns_summary(seeded_client):
    r = seeded_client.get("/api/dashboard/stats")
    assert r.status_code == 200
    data = r.json()
    assert "summary" in data
    summary = data["summary"]
    assert "total_startups" in summary
    assert "total_founders" in summary
    assert summary["total_startups"] >= 30
    assert summary["total_founders"] >= 30
