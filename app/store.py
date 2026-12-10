from typing import List, Dict, Optional
from app.models import PolicyConfig, ParsedFunction, QualityReport, CodeFile
from app.ingestion import RepositoryParser
from app.repo_manager import repo_manager

class ProjectContextStore:
    """
    Project Context & Rule Store as defined in CodeGuardian Section IV-B.
    Acts as externalized repository memory so that agent context windows
    do not lose track of existing utilities, policies, or past analysis.
    """
    def __init__(self):
        self.policy: PolicyConfig = PolicyConfig()
        self.indexed_codebase: List[ParsedFunction] = []
        self.reports_history: List[QualityReport] = []
        self.sync_with_repo()

    def sync_with_repo(self):
        """Scans the dummy repository on disk and indexes all existing symbols into memory."""
        parser = RepositoryParser()
        files = repo_manager.get_all_python_files()
        new_index = []
        for file in files:
            funcs, _, _ = parser.parse_file(file)
            new_index.extend(funcs)
        self.indexed_codebase = new_index

    def get_policy(self) -> PolicyConfig:
        return self.policy

    def update_policy(self, new_policy: PolicyConfig):
        self.policy = new_policy

    def get_indexed_functions(self) -> List[ParsedFunction]:
        return self.indexed_codebase

    def add_to_index(self, func: ParsedFunction):
        # Avoid duplicate index entries
        for existing in self.indexed_codebase:
            if existing.file == func.file and existing.name == func.name:
                return
        self.indexed_codebase.append(func)

    def record_report(self, report: QualityReport):
        # Re-evaluating the same PR replaces its previous report (newest first).
        self.reports_history = [r for r in self.reports_history if r.pr_id != report.pr_id]
        self.reports_history.insert(0, report)

    def get_reports(self) -> List[QualityReport]:
        return self.reports_history

# Singleton in-memory store for bare-bones PoC
context_store = ProjectContextStore()
