from typing import List, Tuple, Dict, Any
from app.models import ParsedFunction, ModuleFinding, Severity, PolicyConfig
from app.ai_service import ai_service

class DocumentationGenerationEngine:
    """
    Module 5 in Paper: Documentation Generation Engine.
    Detects missing or stale documentation and automatically drafts
    docstrings and API specifications to keep docs synchronised with code.
    """

    def evaluate_and_generate(
        self,
        functions: List[ParsedFunction],
        policy: PolicyConfig
    ) -> Tuple[List[ModuleFinding], List[Dict[str, str]], Dict[str, Any]]:
        findings: List[ModuleFinding] = []
        generated_docs: List[Dict[str, str]] = []

        total_functions = len(functions)
        missing_doc_count = 0

        for func in functions:
            if not func.docstring or func.docstring.strip() == "":
                missing_doc_count += 1

                # Generate drafted docstring via AI Engine (LLM or heuristic fallback)
                draft = ai_service.generate_documentation(func.name, func.args, func.raw_code)
                generated_docs.append({
                    "function": func.name,
                    "file": func.file,
                    "line": str(func.line),
                    "drafted_docstring": draft
                })

                severity = Severity.WARNING if policy.require_docstrings else Severity.INFO
                findings.append(ModuleFinding(
                    module="Documentation Engine",
                    severity=severity,
                    file=func.file,
                    line=func.line,
                    message=f"Missing docstring for function '{func.name}'.",
                    suggestion=f"Synchronise documentation. Auto-generated docstring drafted: '{draft.strip()}'"
                ))

        doc_coverage_pct = 100.0 if total_functions == 0 else ((total_functions - missing_doc_count) / total_functions) * 100.0

        metrics: Dict[str, Any] = {
            "total_functions": total_functions,
            "missing_docstrings": missing_doc_count,
            "doc_coverage_pct": round(doc_coverage_pct, 1),
            "generated_drafts_count": len(generated_docs)
        }

        return findings, generated_docs, metrics
