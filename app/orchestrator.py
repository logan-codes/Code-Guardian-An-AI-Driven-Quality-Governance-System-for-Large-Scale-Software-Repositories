from typing import List
from app.models import (
    PullRequestPayload,
    QualityReport,
    GateDecision,
    Severity,
    ModuleFinding,
    ParsedFunction
)
from app.store import ProjectContextStore, context_store
from app.ingestion import RepositoryParser
from app.review import AICodeReviewEngine
from app.test_enforcement import TestEnforcementModule
from app.doc_engine import DocumentationGenerationEngine
from app.duplicate import DuplicateReuseEngine

class AIOrchestrator:
    """
    Central AI Orchestration and Policy Engine (CodeGuardian Section IV-C).
    Coordinates repository parsing, context store querying, module dispatching,
    gate decision making, and remediation generation.
    """
    def __init__(self, store: ProjectContextStore = context_store):
        self.store = store
        self.parser = RepositoryParser()
        self.review_engine = AICodeReviewEngine()
        self.test_engine = TestEnforcementModule()
        self.doc_engine = DocumentationGenerationEngine()
        self.duplicate_engine = DuplicateReuseEngine()

    def evaluate_pr(self, payload: PullRequestPayload) -> QualityReport:
        policy = self.store.get_policy()
        all_findings: List[ModuleFinding] = []
        parsed_functions: List[ParsedFunction] = []

        # 1. Code Ingestion and Parsing
        for f in payload.changed_files:
            funcs, _, parse_findings = self.parser.parse_file(f)
            parsed_functions.extend(funcs)
            all_findings.extend(parse_findings)

        # 2. AI Code Review Engine (Static Rules + Semantic checks)
        review_findings = self.review_engine.analyze(payload.changed_files, policy)
        all_findings.extend(review_findings)

        # 3. Test Enforcement & TDD Compliance
        test_findings, test_metrics = self.test_engine.evaluate(
            changed_functions=parsed_functions,
            test_files=payload.test_files,
            reported_coverage_pct=payload.coverage_pct,
            commit_history=payload.commit_history,
            policy=policy
        )
        all_findings.extend(test_findings)

        # 4. Documentation Generation Engine
        doc_findings, generated_docs, doc_metrics = self.doc_engine.evaluate_and_generate(
            functions=parsed_functions,
            policy=policy
        )
        all_findings.extend(doc_findings)

        # 5. Duplicate and Reuse Detection Module
        duplicate_findings, duplicate_metrics = self.duplicate_engine.analyze(
            new_functions=parsed_functions,
            indexed_functions=self.store.get_indexed_functions(),
            policy=policy
        )
        all_findings.extend(duplicate_findings)

        # 6. Policy-based Merge Gate Decision (PASS / FAIL / REVIEW)
        has_errors = any(f.severity == Severity.ERROR for f in all_findings)
        has_warnings = any(f.severity == Severity.WARNING for f in all_findings)

        if has_errors:
            decision = GateDecision.FAIL
            summary = "Merge Blocked: One or more critical governance policy checks failed."
        elif has_warnings:
            decision = GateDecision.REVIEW
            summary = "Flagged for Review: Code passed hard gates but has advisory warnings."
        else:
            decision = GateDecision.PASS
            summary = "Merge Allowed: All quality, test, documentation, and reuse policies passed."

        # 7. Actionable Remediation Feedback
        remediation_steps = []
        for finding in all_findings:
            if finding.suggestion and finding.suggestion not in remediation_steps:
                remediation_steps.append(f"[{finding.module}] {finding.suggestion}")

        if not remediation_steps:
            remediation_steps.append("No remediations required. Code satisfies all governance rules.")

        report = QualityReport(
            pr_id=payload.pr_id,
            repo_name=payload.repo_name,
            author=payload.author,
            decision=decision,
            summary=summary,
            findings=all_findings,
            test_metrics=test_metrics,
            doc_metrics=doc_metrics,
            duplicate_metrics=duplicate_metrics,
            generated_docs=generated_docs,
            remediation_steps=remediation_steps
        )

        # Record in Project Context Store for audit & historical tracking
        self.store.record_report(report)

        # If passed or reviewed, optionally index the newly verified functions into context store
        if decision == GateDecision.PASS:
            for func in parsed_functions:
                self.store.add_to_index(func)

        return report
