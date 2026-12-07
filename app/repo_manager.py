import os
import shutil
import json
from pathlib import Path
from typing import List, Dict, Any, Optional
from app.models import CodeFile, ParsedFunction
from app.ingestion import RepositoryParser

# Resolve repo + memory paths relative to the project root, not the process
# working directory. This keeps the backend pointed at the same files no matter
# where `python run.py` (or the start script) is launched from.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_ROOT / "dummy_repo"
MEMORY_FILE = PROJECT_ROOT / "repo_memory.json"

SEED_FILES = {
    "src/core/pricing.py": '''"""
Pricing and billing calculation engine.
"""

def calculate_discount(price: float, discount_rate: float) -> float:
    """Calculates discount amount based on base price and rate."""
    return price * (1.0 - discount_rate)

def calculate_tax(amount: float, tax_rate: float = 0.05) -> float:
    """Calculates sales tax on a given amount."""
    return amount * tax_rate
''',
    "src/security/auth.py": '''"""
Authentication and security token management.
"""
import hashlib

def hash_password(raw_password: str, salt: str) -> str:
    """Hashes raw password using secure salt."""
    return hashlib.sha256((raw_password + salt).encode()).hexdigest()

def verify_token(token: str) -> bool:
    """Verifies that an authentication token is valid and unexpired."""
    return isinstance(token, str) and len(token) > 10
''',
    "src/utils/formatting.py": '''"""
Formatting helper utilities for numbers and text.
"""

def format_currency(amount: float, currency_symbol: str = "$") -> str:
    """Formats float amount into currency string."""
    return f"{currency_symbol}{amount:,.2f}"

def slugify(text: str) -> str:
    """Converts a string to a clean URL slug."""
    return "-".join(text.lower().strip().split())
''',
    "tests/test_pricing.py": '''"""
Unit tests for pricing calculations.
"""
from src.core.pricing import calculate_discount, calculate_tax

def test_calculate_discount():
    assert calculate_discount(100.0, 0.2) == 80.0
    assert calculate_discount(50.0, 0.0) == 50.0

def test_calculate_tax():
    assert calculate_tax(100.0, 0.05) == 5.0
''',
    "tests/test_auth.py": '''"""
Unit tests for authentication security functions.
"""
from src.security.auth import hash_password, verify_token

def test_hash_password():
    h1 = hash_password("secret123", "salt1")
    assert len(h1) == 64

def test_verify_token():
    assert verify_token("valid_token_1234567") is True
    assert verify_token("short") is False
''',
    "README.md": '''# Dummy Project Repository

Managed under CodeGuardian Quality Governance Gate.
Every merge into `main` is gated by automated AST analysis, test enforcement, doc synchronization, and duplicate detection.
'''
}

class RepoManager:
    """
    Manages the dummy repository on disk and provides persistent memory.
    Implements Section IV-A & IV-B externalized memory.
    """
    def __init__(self, root: Path = REPO_ROOT):
        self.root = root.resolve()
        self.commits_log: List[Dict[str, Any]] = []
        self._ensure_repo_initialized()
        self._load_memory()

    def _ensure_repo_initialized(self):
        """Initializes dummy repository directory with seed files if not already present."""
        if not self.root.exists() or not any(self.root.iterdir()):
            self.reset_repo()
        else:
            self._ensure_seed_if_empty()

    def _ensure_seed_if_empty(self):
        for rel_path, content in SEED_FILES.items():
            full_path = self.root / rel_path
            if not full_path.exists():
                full_path.parent.mkdir(parents=True, exist_ok=True)
                full_path.write_text(content, encoding="utf-8")

    def reset_repo(self):
        """Resets the dummy repository to clean default state."""
        if self.root.exists():
            shutil.rmtree(self.root, ignore_errors=True)
        self.root.mkdir(parents=True, exist_ok=True)

        for rel_path, content in SEED_FILES.items():
            full_path = self.root / rel_path
            full_path.parent.mkdir(parents=True, exist_ok=True)
            full_path.write_text(content, encoding="utf-8")

        self.commits_log = [
            {
                "commit_hash": "c0de001",
                "branch": "main",
                "author": "system",
                "message": "Initial repository setup with core pricing, auth, and formatting modules",
                "files_changed": list(SEED_FILES.keys()),
                "timestamp": "2026-11-16T12:00:00Z"
            }
        ]
        self._save_memory()

    def get_file_tree(self) -> List[Dict[str, Any]]:
        """Returns recursive file tree JSON for frontend IDE explorer."""
        def build_tree(current_dir: Path) -> List[Dict[str, Any]]:
            items = []
            try:
                for entry in sorted(current_dir.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower())):
                    if entry.name.startswith(".") or entry.name == "__pycache__":
                        continue
                    rel_path = entry.relative_to(self.root).as_posix()
                    if entry.is_dir():
                        items.append({
                            "name": entry.name,
                            "path": rel_path,
                            "type": "directory",
                            "children": build_tree(entry)
                        })
                    else:
                        items.append({
                            "name": entry.name,
                            "path": rel_path,
                            "type": "file",
                            "size": entry.stat().st_size
                        })
            except Exception:
                pass
            return items

        return build_tree(self.root)

    def read_file(self, rel_path: str) -> Optional[str]:
        """Reads a file from the dummy repository."""
        target = (self.root / rel_path).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError("Access denied outside repository root")
        if not target.exists() or target.is_dir():
            return None
        return target.read_text(encoding="utf-8")

    def write_file(self, rel_path: str, content: str) -> str:
        """Writes or creates a file in the dummy repository."""
        target = (self.root / rel_path).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError("Access denied outside repository root")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        return rel_path

    def create_folder(self, rel_path: str) -> str:
        """Creates a folder in the dummy repository."""
        target = (self.root / rel_path).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError("Access denied outside repository root")
        target.mkdir(parents=True, exist_ok=True)
        return rel_path

    def delete_item(self, rel_path: str) -> bool:
        """Deletes a file or directory."""
        target = (self.root / rel_path).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError("Access denied outside repository root")
        if target.exists():
            if target.is_dir():
                shutil.rmtree(target)
            else:
                target.unlink()
            return True
        return False

    def get_all_python_files(self) -> List[CodeFile]:
        """Scans the repository and returns all python files."""
        files = []
        for path in self.root.rglob("*.py"):
            rel = path.relative_to(self.root).as_posix()
            try:
                content = path.read_text(encoding="utf-8")
                files.append(CodeFile(filename=rel, content=content))
            except Exception:
                pass
        return files

    def merge_pr(
        self,
        pr_id: str,
        author: str,
        commit_message: str,
        branch: str,
        changed_files: List[CodeFile]
    ) -> Dict[str, Any]:
        """
        Merges approved PR changes directly into the repository on disk,
        updates git commit history, and triggers re-indexing into external memory.
        """
        import uuid
        import datetime

        commit_hash = f"mrg-{uuid.uuid4().hex[:7]}"
        affected = []

        for f in changed_files:
            self.write_file(f.filename, f.content)
            affected.append(f.filename)

        commit_entry = {
            "commit_hash": commit_hash,
            "pr_id": pr_id,
            "branch": branch or "main",
            "author": author,
            "message": commit_message,
            "files_changed": affected,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        self.commits_log.insert(0, commit_entry)
        self._save_memory()

        return commit_entry

    def get_commits(self) -> List[Dict[str, Any]]:
        return self.commits_log

    def _save_memory(self):
        """Persists audit log to disk."""
        try:
            MEMORY_FILE.write_text(json.dumps({
                "commits_log": self.commits_log
            }, indent=2), encoding="utf-8")
        except Exception:
            pass

    def _load_memory(self):
        """Loads persistent audit log if exists."""
        if MEMORY_FILE.exists():
            try:
                data = json.loads(MEMORY_FILE.read_text(encoding="utf-8"))
                self.commits_log = data.get("commits_log", [])
            except Exception:
                pass

repo_manager = RepoManager()
