from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum

class GateDecision(str, Enum):
    PASS = "PASS"
    REVIEW = "REVIEW"
    FAIL = "FAIL"

class Severity(str, Enum):
    INFO = "INFO"
    WARNING = "WARNING"
    ERROR = "ERROR"

class PolicyConfig(BaseModel):
    min_coverage_pct: float = Field(default=80.0, description="Minimum test coverage percentage required")
    enforce_tdd: bool = Field(default=True, description="Enforce test-first commit or accompanying tests")
    require_docstrings: bool = Field(default=True, description="Require docstrings for all exported functions")
    duplicate_similarity_threshold: float = Field(default=0.70, description="Similarity threshold for duplicate code detection")
    block_on_security_issues: bool = Field(default=True, description="Block merge on critical security issues")
    groq_api_key: Optional[str] = Field(default="", description="Groq API Key for live AI review, doc generation, and remediation")
    groq_model: str = Field(default="llama-3.1-8b-instant", description="Groq model name")
    gemini_api_key: Optional[str] = Field(default="", description="Google Gemini API Key as alternative free provider")

class CodeFile(BaseModel):
    filename: str
    content: str

class PullRequestPayload(BaseModel):
    repo_name: str = "main-repo"
    pr_id: str = "PR-101"
    author: str = "vibe-coder"
    commit_message: str = "feat: add user authentication and calculation logic"
    changed_files: List[CodeFile] = []
    test_files: List[CodeFile] = []
    coverage_pct: Optional[float] = None
    commit_history: Optional[List[str]] = Field(default_factory=list)

class ModuleFinding(BaseModel):
    module: str
    severity: Severity
    file: str
    line: Optional[int] = None
    message: str
    suggestion: Optional[str] = None

class ParsedFunction(BaseModel):
    name: str
    file: str
    line: int
    args: List[str]
    docstring: Optional[str] = None
    ast_tokens: List[str] = []
    raw_code: str = ""

class QualityReport(BaseModel):
    pr_id: str
    repo_name: str
    author: str
    decision: GateDecision
    summary: str
    findings: List[ModuleFinding]
    test_metrics: Dict[str, Any]
    doc_metrics: Dict[str, Any]
    duplicate_metrics: Dict[str, Any]
    generated_docs: List[Dict[str, str]] = []
    remediation_steps: List[str]
