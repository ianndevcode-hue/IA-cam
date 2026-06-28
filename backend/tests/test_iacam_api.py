"""IACam Edge AI backend API tests.

Covers:
- root health check
- model catalog
- job lifecycle (create -> processing -> terminal state)
- retry endpoint
- delete endpoint

Note: fal.ai balance is exhausted on the account; failed jobs with the
'Exhausted balance' message are TREATED AS PASS for integration wiring
(see review_request: expected billing condition, not a code defect).
"""
import base64
import os
import time
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

# tiny valid 1x1 JPEG (base64) - small payload for fast upload
TINY_JPEG_B64 = (
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB"
    "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/9sAQwEBAQEBAQEBAQEBAQEBAQEB"
    "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/8AAEQgA"
    "AQABAwEiAAIRAQMRAf/EABUAAQEAAAAAAAAAAAAAAAAAAAAJ/8QAFBABAAAAAAAAAAAAAAAA"
    "AAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwD"
    "AQACEQMRAD8AfwD/2Q=="
)


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ------------------------ root / health -----------------------------------
def test_root_health(session):
    r = session.get(f"{API}/")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("status") == "ok"
    assert body.get("fal_configured") is True


# ------------------------ models ------------------------------------------
def test_models_catalog(session):
    r = session.get(f"{API}/models")
    assert r.status_code == 200, r.text
    models = r.json()
    assert isinstance(models, list)
    assert len(models) == 5
    ids = {m["id"] for m in models}
    assert {"real-esrgan-4x", "real-esrgan-2x", "realesrnet-4x",
            "general-v3-4x", "anime-art-4x"} <= ids
    for m in models:
        for k in ("id", "fal_model", "name", "desc", "scale", "size_mb", "recommended"):
            assert k in m, f"missing {k} in model {m}"


# ------------------------ jobs lifecycle ----------------------------------
@pytest.fixture(scope="module")
def created_job(session):
    payload = {
        "name": "TEST_lifecycle",
        "image_base64": TINY_JPEG_B64,
        "model_id": "general-v3-4x",
        "scale": 4,
        "face": False,
        "source_width": 1,
        "source_height": 1,
    }
    r = session.post(f"{API}/jobs", json=payload)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["status"] == "queued"
    assert j["model_id"] == "general-v3-4x"
    assert j["model_name"] == "Geral v3 4×"
    assert j["scale"] == 4
    assert "id" in j and j["id"]
    return j


def test_create_job_returns_queued(created_job):
    assert created_job["status"] == "queued"
    assert created_job["progress"] == 0


def test_create_job_invalid_model(session):
    r = session.post(f"{API}/jobs", json={
        "name": "TEST_bad", "image_base64": TINY_JPEG_B64,
        "model_id": "does-not-exist",
    })
    assert r.status_code == 400


def test_get_job_lifecycle(session, created_job):
    """Poll job until it leaves queued; accept failed-with-exhausted-balance
    as a valid terminal state (billing-only, not a wiring bug)."""
    jid = created_job["id"]
    saw_processing = False
    terminal = None
    for _ in range(40):  # ~40s budget
        r = session.get(f"{API}/jobs/{jid}")
        assert r.status_code == 200, r.text
        j = r.json()
        if j["status"] == "processing":
            saw_processing = True
        if j["status"] in ("done", "failed"):
            terminal = j
            break
        time.sleep(1)
    assert terminal is not None, "Job did not reach terminal state in time"
    # Either it worked (done) or failed with the expected fal billing message
    if terminal["status"] == "failed":
        err = (terminal.get("error") or "").lower()
        # accept the documented billing error as PASS
        assert any(k in err for k in ("exhausted", "balance", "credit", "402", "payment")), \
            f"Unexpected failure: {terminal.get('error')}"
    else:
        assert terminal["status"] == "done"
        assert terminal.get("result_url")


def test_list_jobs_contains_created(session, created_job):
    r = session.get(f"{API}/jobs")
    assert r.status_code == 200
    jobs = r.json()
    assert any(j["id"] == created_job["id"] for j in jobs)


def test_retry_job(session, created_job):
    jid = created_job["id"]
    r = session.post(f"{API}/jobs/{jid}/retry")
    # When source_url is missing (fal upload failed before billing reject), retry returns 400.
    # When source_url exists, retry returns 200 with status reset to queued.
    assert r.status_code in (200, 400), r.text
    if r.status_code == 200:
        body = r.json()
        assert body["status"] == "queued"
        assert body["progress"] == 0


def test_delete_job(session, created_job):
    jid = created_job["id"]
    r = session.delete(f"{API}/jobs/{jid}")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body == {"deleted": True, "id": jid}

    # verify gone
    r2 = session.get(f"{API}/jobs/{jid}")
    assert r2.status_code == 404


def test_delete_nonexistent(session):
    r = session.delete(f"{API}/jobs/does-not-exist-xyz")
    assert r.status_code == 404
