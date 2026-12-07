import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.models import GateDecision

client = TestClient(app)

def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

def test_pass_scenario():
    """Scenario 1: Code with tests, docstrings, high coverage, test-first commit -> PASS"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-001",
        "author": "dev-alice",
        "commit_message": "feat: add user status validator",
        "changed_files": [
            {
                "filename": "auth/validator.py",
                "content": 'def validate_status(status: str) -> bool:\n    """Validates user status string."""\n    return status in ["active", "pending"]'
            }
        ],
        "test_files": [
            {
                "filename": "tests/test_validator.py",
                "content": 'def test_validate_status():\n    assert validate_status("active") == True'
            }
        ],
        "coverage_pct": 95.0,
        "commit_history": [
            "test: add unit test for status validation",
            "feat: implement validate_status logic"
        ]
    }
    res = client.post("/api/evaluate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["decision"] == GateDecision.PASS.value
    assert "Merge Allowed" in data["summary"]

def test_review_scenario():
    """Scenario 2: Code with tests and coverage, but missing docstring -> REVIEW (advisory warning)"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-002",
        "author": "dev-bob",
        "commit_message": "feat: add calculate score helper",
        "changed_files": [
            {
                "filename": "math/score.py",
                "content": 'def compute_score(base: int, multiplier: int) -> int:\n    return base * multiplier'
            }
        ],
        "test_files": [
            {
                "filename": "tests/test_score.py",
                "content": 'def test_compute_score():\n    assert compute_score(10, 2) == 20'
            }
        ],
        "coverage_pct": 85.0,
        "commit_history": ["test: add test", "feat: compute score"]
    }
    res = client.post("/api/evaluate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["decision"] == GateDecision.REVIEW.value
    assert len(data["generated_docs"]) > 0

def test_fail_security_eval():
    """Scenario 3: Dangerous eval() call -> FAIL (critical security block)"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-003",
        "author": "dev-vibe",
        "commit_message": "feat: dynamic calculator",
        "changed_files": [
            {
                "filename": "calc/danger.py",
                "content": 'def execute_expr(expr: str):\n    """Evaluate expression."""\n    return eval(expr)'
            }
        ],
        "test_files": [
            {
                "filename": "tests/test_danger.py",
                "content": 'def test_execute_expr():\n    assert execute_expr("1+1") == 2'
            }
        ],
        "coverage_pct": 90.0
    }
    res = client.post("/api/evaluate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["decision"] == GateDecision.FAIL.value
    assert any("eval" in f["message"] for f in data["findings"])

def test_fail_low_coverage():
    """Scenario 4: Test coverage below threshold -> FAIL"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-004",
        "author": "dev-charlie",
        "commit_message": "feat: untested feature",
        "changed_files": [
            {
                "filename": "core/untested.py",
                "content": 'def do_heavy_work():\n    """Work doc."""\n    return 42'
            }
        ],
        "test_files": [],
        "coverage_pct": 35.0
    }
    res = client.post("/api/evaluate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["decision"] == GateDecision.FAIL.value

def test_fail_duplicate_code():
    """Scenario 5: Redundant implementation identical to existing repository function -> FAIL"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-005",
        "author": "dev-vibe",
        "commit_message": "feat: duplicate discount calculation",
        "changed_files": [
            {
                "filename": "billing/dup.py",
                "content": 'def calculate_discount(price: float, discount_rate: float) -> float:\n    """Calculate discount."""\n    return price * (1.0 - discount_rate)'
            }
        ],
        "test_files": [
            {
                "filename": "tests/test_dup.py",
                "content": 'def test_calculate_discount():\n    pass'
            }
        ],
        "coverage_pct": 90.0,
        "commit_history": ["test: add test", "feat: discount"]
    }
    res = client.post("/api/evaluate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["decision"] == GateDecision.FAIL.value
    assert data["duplicate_metrics"]["duplicate_count"] >= 1

def test_ci_webhook():
    """Scenario 6: CI/CD Webhook format"""
    payload = {
        "repo_name": "alpha-repo",
        "pr_id": "PR-006",
        "author": "ci-bot",
        "commit_message": "feat: webhook test",
        "changed_files": [],
        "test_files": [],
        "coverage_pct": 100.0
    }
    res = client.post("/api/webhook", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "gate_decision" in data
    assert data["can_merge"] is True

def test_context_and_policy_endpoints():
    """Test policy retrieval and context inspection"""
    p_res = client.get("/api/policy")
    assert p_res.status_code == 200
    assert "min_coverage_pct" in p_res.json()

    c_res = client.get("/api/context")
    assert c_res.status_code == 200
    assert c_res.json()["total_indexed_functions"] >= 3

def test_groq_policy_and_test_endpoint():
    """Test updating policy with Groq API key and calling test endpoint"""
    p_res = client.post("/api/policy", json={
        "min_coverage_pct": 80.0,
        "enforce_tdd": True,
        "require_docstrings": True,
        "duplicate_similarity_threshold": 0.70,
        "block_on_security_issues": True,
        "groq_api_key": "gsk_test_fake_key",
        "groq_model": "llama-3.3-70b-versatile"
    })
    assert p_res.status_code == 200
    data = p_res.json()
    assert data["groq_api_key"] == "gsk_test_fake_key"
    assert data["groq_model"] == "llama-3.3-70b-versatile"

    # Test the test-groq endpoint with empty key
    t_res = client.post("/api/test-groq", json={"api_key": "", "model": "llama-3.3-70b-versatile"})
    assert t_res.status_code == 200
    assert t_res.json()["ok"] is False

def test_repo_manager_endpoints():
    """Test dummy repository tree, file read/write, commit, and memory sync"""
    # 1. Tree
    tree_res = client.get("/api/repo/tree")
    assert tree_res.status_code == 200
    assert len(tree_res.json()["tree"]) > 0

    # 2. File Read
    file_res = client.get("/api/repo/file?path=src/core/pricing.py")
    assert file_res.status_code == 200
    assert "calculate_discount" in file_res.json()["content"]

    # 3. Merge PR into Repo
    merge_res = client.post("/api/repo/merge", json={
        "pr_id": "PR-TEST-MERGE",
        "author": "tester",
        "commit_message": "feat: test merge into dummy repo",
        "branch": "main",
        "changed_files": [
            {
                "filename": "src/services/metrics.py",
                "content": 'def compute_ratio(a: float, b: float) -> float:\n    """Computes ratio."""\n    return a / b if b != 0 else 0.0\n'
            }
        ]
    })
    assert merge_res.status_code == 200
    assert merge_res.json()["ok"] is True

    # 4. Verify file was written to disk and context updated
    new_file = client.get("/api/repo/file?path=src/services/metrics.py")
    assert new_file.status_code == 200
    assert "compute_ratio" in new_file.json()["content"]

    # 5. Verify commits log
    commits = client.get("/api/repo/commits")
    assert commits.status_code == 200
    assert any(c["pr_id"] == "PR-TEST-MERGE" for c in commits.json()["commits"])
