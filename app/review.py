import ast
import re
from typing import List
from app.models import CodeFile, ModuleFinding, Severity, PolicyConfig
from app.ai_service import ai_service

class AICodeReviewEngine:
    """
    Module 3 in Paper: AI Code Review Engine.
    Combines static analysis rule-checking with LLM-based semantic defect analysis
    to produce file- and line-level review feedback.
    """

    DANGEROUS_CALLS = {"eval", "exec", "os.system"}
    SECRET_PATTERNS = [
        re.compile(r"""(?i)(?:api_key|secret|token|password|auth_token)\s*=\s*['"][a-zA-Z0-9_\-]{8,}['"]"""),
        re.compile(r"""(?i)ghp_[a-zA-Z0-9]{20,}"""), # GitHub PAT format
    ]

    def analyze(self, files: List[CodeFile], policy: PolicyConfig) -> List[ModuleFinding]:
        findings: List[ModuleFinding] = []

        for f in files:
            # 1. Regex & Pattern Checks (Secrets, Credentials)
            for idx, line in enumerate(f.content.splitlines(), start=1):
                for pat in self.SECRET_PATTERNS:
                    if pat.search(line):
                        severity = Severity.ERROR if policy.block_on_security_issues else Severity.WARNING
                        findings.append(ModuleFinding(
                            module="AI Code Review",
                            severity=severity,
                            file=f.filename,
                            line=idx,
                            message="Potential hardcoded secret or credential detected in source.",
                            suggestion="Use environment variables or a secrets manager instead of hardcoding credentials."
                        ))

            # 2. LLM-based Semantic Analysis
            semantic_results = ai_service.semantic_review(f.content, f.filename)
            for s in semantic_results:
                sev = Severity.ERROR if s.get("severity") == "ERROR" else Severity.WARNING
                findings.append(ModuleFinding(
                    module="AI Code Review (Semantic LLM)",
                    severity=sev,
                    file=f.filename,
                    line=s.get("line"),
                    message=f"[LLM Semantic Analysis] {s.get('message', '')}",
                    suggestion=s.get("suggestion")
                ))

            # 3. AST-Based Static Rule Analysis
            try:
                tree = ast.parse(f.content, filename=f.filename)
            except SyntaxError:
                # Already captured by RepositoryParser
                continue

            for node in ast.walk(tree):
                # Dangerous calls: eval, exec, os.system
                if isinstance(node, ast.Call):
                    called_name = None
                    if isinstance(node.func, ast.Name):
                        called_name = node.func.id
                    elif isinstance(node.func, ast.Attribute):
                        called_name = f"{getattr(node.func.value, 'id', '')}.{node.func.attr}"

                    if called_name in self.DANGEROUS_CALLS or called_name == "os.system":
                        severity = Severity.ERROR if policy.block_on_security_issues else Severity.WARNING
                        findings.append(ModuleFinding(
                            module="AI Code Review",
                            severity=severity,
                            file=f.filename,
                            line=node.lineno,
                            message=f"Critical Security Risk: Unsafe execution via '{called_name}()'.",
                            suggestion=f"Refactor to avoid '{called_name}()'. Use safe parsing or standard library alternatives."
                        ))

                # Bare except: / except Exception: pass
                elif isinstance(node, ast.ExceptHandler):
                    if node.type is None:
                        findings.append(ModuleFinding(
                            module="AI Code Review",
                            severity=Severity.WARNING,
                            file=f.filename,
                            line=node.lineno,
                            message="Defect / Bad Practice: Bare 'except:' clause catches all exceptions blindly.",
                            suggestion="Catch specific exceptions (e.g., ValueError, KeyError) instead of bare 'except:'."
                        ))
                    elif isinstance(node.body, list) and len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
                        findings.append(ModuleFinding(
                            module="AI Code Review",
                            severity=Severity.WARNING,
                            file=f.filename,
                            line=node.lineno,
                            message="Defect: Swallowing exception with silent 'pass'.",
                            suggestion="Log or properly handle the exception instead of passing silently."
                        ))

                # Semantic check: Large functions (> 50 lines) without comments
                elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    end_line = getattr(node, 'end_lineno', node.lineno)
                    length = end_line - node.lineno
                    if length > 50:
                        findings.append(ModuleFinding(
                            module="AI Code Review",
                            severity=Severity.INFO,
                            file=f.filename,
                            line=node.lineno,
                            message=f"Function '{node.name}' has high length ({length} lines).",
                            suggestion="Consider decomposing this function into smaller, single-responsibility units."
                        ))

        return findings
