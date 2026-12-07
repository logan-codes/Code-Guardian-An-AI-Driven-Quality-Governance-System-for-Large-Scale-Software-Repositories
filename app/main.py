import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from typing import List

from app.models import PullRequestPayload, QualityReport, PolicyConfig
from app.store import context_store
from app.orchestrator import AIOrchestrator

app = FastAPI(
    title="CodeGuardian - AI-Driven Quality Governance System",
    description="Bare-bones Proof-of-Concept for automated CI/CD code review, TDD enforcement, documentation generation, and duplicate code detection.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

orchestrator = AIOrchestrator(store=context_store)
HTML_PATH = Path(__file__).parent / "templates" / "index.html"

@app.get("/api/health")
def health_check():
    from app.ai_service import ai_service
    return {
        "status": "ok",
        "system": "CodeGuardian PoC",
        "ai_provider": ai_service.active_provider
    }

@app.get("/api/policy", response_model=PolicyConfig)
def get_policy():
    """Returns the current team governance policy from the Project Context & Rule Store."""
    return context_store.get_policy()

@app.post("/api/policy", response_model=PolicyConfig)
def update_policy(policy: PolicyConfig):
    """Updates team governance policy thresholds."""
    context_store.update_policy(policy)
    return context_store.get_policy()

@app.post("/api/test-groq")
def test_groq_api(body: dict):
    """Tests live Groq API connectivity."""
    from app.ai_service import ai_service
    key = body.get("api_key", "")
    model = body.get("model", "llama-3.3-70b-versatile")
    return ai_service.test_connection(key, model)

@app.post("/api/groq-models")
def get_groq_models(body: dict):
    """Fetches list of active models directly from Groq using the provided API key."""
    from app.ai_service import ai_service
    key = body.get("api_key", "")
    return ai_service.list_models(key)

@app.post("/api/test-gemini")
def test_gemini_api(body: dict):
    """Tests live Google Gemini API connectivity."""
    from app.ai_service import ai_service
    key = body.get("api_key", "")
    return ai_service.test_gemini(key)

# -------------------------------------------------------------
# Dummy Repository & Externalized Memory Endpoints (Paper IV-A/B)
# -------------------------------------------------------------

@app.get("/api/repo/tree")
def get_repo_tree():
    """Returns the dummy repository file and directory tree."""
    from app.repo_manager import repo_manager
    return {
        "root": "dummy_repo",
        "tree": repo_manager.get_file_tree()
    }

@app.get("/api/repo/file")
def get_repo_file(path: str):
    """Reads a file from the dummy repository."""
    from app.repo_manager import repo_manager
    content = repo_manager.read_file(path)
    if content is None:
        raise HTTPException(status_code=404, detail=f"File '{path}' not found")
    return {"path": path, "content": content}

@app.post("/api/repo/file")
def save_repo_file(body: dict):
    """Creates or updates a file in the dummy repository."""
    from app.repo_manager import repo_manager
    path = body.get("path")
    content = body.get("content", "")
    if not path:
        raise HTTPException(status_code=400, detail="Path is required")
    repo_manager.write_file(path, content)
    context_store.sync_with_repo()
    return {"ok": True, "path": path}

@app.post("/api/repo/folder")
def create_repo_folder(body: dict):
    """Creates a new directory in the dummy repository."""
    from app.repo_manager import repo_manager
    path = body.get("path")
    if not path:
        raise HTTPException(status_code=400, detail="Path is required")
    repo_manager.create_folder(path)
    return {"ok": True, "path": path}

@app.delete("/api/repo/item")
def delete_repo_item(body: dict):
    """Deletes a file or directory from the dummy repository."""
    from app.repo_manager import repo_manager
    path = body.get("path")
    if not path:
        raise HTTPException(status_code=400, detail="Path is required")
    success = repo_manager.delete_item(path)
    if not success:
        raise HTTPException(status_code=404, detail=f"Item '{path}' not found")
    context_store.sync_with_repo()
    return {"ok": True, "path": path}

@app.post("/api/repo/merge")
def merge_pr_into_repo(body: dict):
    """
    Merges approved PR changes directly into the repository on disk,
    updates git commit history, and triggers re-indexing into external memory.
    """
    from app.repo_manager import repo_manager
    from app.models import CodeFile

    pr_id = body.get("pr_id", "PR-NEW")
    author = body.get("author", "developer")
    commit_message = body.get("commit_message", "Merge PR")
    branch = body.get("branch", "main")
    raw_files = body.get("changed_files", [])

    changed_files = [CodeFile(filename=f.get("filename"), content=f.get("content")) for f in raw_files]
    commit_entry = repo_manager.merge_pr(
        pr_id=pr_id,
        author=author,
        commit_message=commit_message,
        branch=branch,
        changed_files=changed_files
    )

    # Re-sync externalized memory with newly merged repository contents
    context_store.sync_with_repo()

    return {
        "ok": True,
        "message": f"Successfully merged {pr_id} into {branch}",
        "commit": commit_entry,
        "indexed_functions": len(context_store.get_indexed_functions())
    }

@app.get("/api/repo/commits")
def get_repo_commits():
    """Returns repository commit and merge history."""
    from app.repo_manager import repo_manager
    return {
        "commits": repo_manager.get_commits()
    }

@app.post("/api/repo/reset")
def reset_dummy_repo():
    """Resets the dummy repository and memory back to clean initial state."""
    from app.repo_manager import repo_manager
    repo_manager.reset_repo()
    context_store.sync_with_repo()
    return {
        "ok": True,
        "message": "Repository and context memory successfully reset to initial state",
        "indexed_functions": len(context_store.get_indexed_functions())
    }

@app.get("/api/context")
def get_context():
    """Returns indexed repository symbols stored in the externalized project context store."""
    funcs = context_store.get_indexed_functions()
    return {
        "total_indexed_functions": len(funcs),
        "functions": [f.model_dump() for f in funcs]
    }

@app.get("/api/reports", response_model=List[QualityReport])
def get_reports():
    """Returns history of PR quality reports and gate decisions."""
    return context_store.get_reports()

@app.post("/api/evaluate", response_model=QualityReport)
def evaluate_pr(payload: PullRequestPayload):
    """
    Main evaluation pipeline:
    1. AST Parsing -> 2. AI Code Review -> 3. TDD Enforcement -> 4. Doc Generation -> 5. Duplicate Detection -> 6. Merge Gate (PASS/REVIEW/FAIL)
    """
    try:
        report = orchestrator.evaluate_pr(payload)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/webhook")
def ci_webhook(payload: PullRequestPayload):
    """Simulates CI/CD pipeline trigger hook (GitHub Actions / GitLab CI)."""
    report = orchestrator.evaluate_pr(payload)
    return {
        "event": "pull_request",
        "action": "gate_evaluated",
        "gate_decision": report.decision,
        "can_merge": report.decision == "PASS",
        "requires_manual_approval": report.decision == "REVIEW",
        "summary": report.summary,
        "remediation_count": len(report.remediation_steps)
    }

@app.get("/", response_class=HTMLResponse)
def dashboard_ui():
    """Interactive Quality Dashboard as described in Paper Fig. 1 and Fig. 2."""
    if HTML_PATH.exists():
        return HTMLResponse(content=HTML_PATH.read_text(encoding="utf-8"))
    return HTMLResponse(content="<h1>CodeGuardian API Running</h1><p>Visit /docs for OpenAPI specs.</p>")
