import re
from typing import List, Tuple, Dict, Any, Optional
from app.models import CodeFile, ParsedFunction, ModuleFinding, Severity, PolicyConfig

class TestEnforcementModule:
    """
    Module 4 in Paper: Test Enforcement and TDD Compliance Module.
    Verifies that:
      1. New functionality is accompanied by corresponding unit tests.
      2. Test coverage threshold is satisfied.
      3. Commit history reflects a test-first pattern when TDD is mandated by policy.
    """

    def evaluate(
        self,
        changed_functions: List[ParsedFunction],
        test_files: List[CodeFile],
        reported_coverage_pct: Optional[float],
        commit_history: Optional[List[str]],
        policy: PolicyConfig
    ) -> Tuple[List[ModuleFinding], Dict[str, Any]]:
        findings: List[ModuleFinding] = []
        metrics: Dict[str, Any] = {
            "total_changed_functions": len(changed_functions),
            "untested_functions": [],
            "coverage_pct": reported_coverage_pct,
            "min_required_coverage": policy.min_coverage_pct,
            "tdd_compliant": True,
            "accompanying_test_files": len(test_files)
        }

        # 1. Check for Accompanying Tests for Each Changed Function
        all_test_content = "\n".join([tf.content for tf in test_files]).lower()

        for func in changed_functions:
            expected_test_name = f"test_{func.name.lower()}"
            if expected_test_name not in all_test_content and func.name.lower() not in all_test_content:
                metrics["untested_functions"].append(func.name)
                findings.append(ModuleFinding(
                    module="Test Enforcement (TDD)",
                    severity=Severity.ERROR if policy.enforce_tdd else Severity.WARNING,
                    file=func.file,
                    line=func.line,
                    message=f"Missing accompanying test for newly introduced/modified function '{func.name}'.",
                    suggestion=f"Add unit test function '{expected_test_name}()' in tests/ directory."
                ))

        # 2. Check Coverage Percentage
        if reported_coverage_pct is not None:
            if reported_coverage_pct < policy.min_coverage_pct:
                findings.append(ModuleFinding(
                    module="Test Enforcement (TDD)",
                    severity=Severity.ERROR,
                    file="project_coverage",
                    line=None,
                    message=f"Test coverage ({reported_coverage_pct:.1f}%) is below configured policy threshold ({policy.min_coverage_pct:.1f}%).",
                    suggestion=f"Write additional tests to increase branch/line coverage to at least {policy.min_coverage_pct:.1f}%."
                ))
        elif len(test_files) == 0 and len(changed_functions) > 0:
            findings.append(ModuleFinding(
                module="Test Enforcement (TDD)",
                severity=Severity.ERROR if policy.enforce_tdd else Severity.WARNING,
                file="test_suite",
                line=None,
                message="No test files provided in pull request change set.",
                suggestion="Add test files (e.g., test_*.py) to validate your changes."
            ))

        # 3. Validate TDD Commit-First Pattern (if commit history provided)
        if policy.enforce_tdd and commit_history:
            # TDD pattern: commits containing 'test' should precede or accompany 'feat'/'fix'
            has_test_commit = any(re.search(r'\btest\b', msg, re.I) for msg in commit_history)
            has_feat_commit = any(re.search(r'\b(feat|fix|implement)\b', msg, re.I) for msg in commit_history)

            if has_feat_commit and not has_test_commit:
                metrics["tdd_compliant"] = False
                findings.append(ModuleFinding(
                    module="Test Enforcement (TDD)",
                    severity=Severity.WARNING,
                    file="git_history",
                    line=None,
                    message="TDD Policy Violation: Commit history does not show a test-first commit pattern.",
                    suggestion="Practice TDD: Commit your failing test case before implementing the feature code."
                ))

        return findings, metrics
