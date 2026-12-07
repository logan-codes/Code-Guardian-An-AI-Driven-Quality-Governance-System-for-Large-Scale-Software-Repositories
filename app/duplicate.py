from typing import List, Tuple, Dict, Any
from app.models import ParsedFunction, ModuleFinding, Severity, PolicyConfig

class DuplicateReuseEngine:
    """
    Module 6 in Paper: Duplicate and Reuse Detection Module.
    Compares incoming functions against the repository context store
    using AST structural and token-level similarity to flag redundant logic
    and recommend existing module reuse.
    """

    def analyze(
        self,
        new_functions: List[ParsedFunction],
        indexed_functions: List[ParsedFunction],
        policy: PolicyConfig
    ) -> Tuple[List[ModuleFinding], Dict[str, Any]]:
        findings: List[ModuleFinding] = []
        duplicate_matches: List[Dict[str, Any]] = []

        for new_f in new_functions:
            for existing_f in indexed_functions:
                # Avoid comparing the exact same file and line if re-evaluating
                if new_f.file == existing_f.file and new_f.line == existing_f.line:
                    continue

                sim = self._compute_similarity(new_f, existing_f)
                if sim >= policy.duplicate_similarity_threshold:
                    duplicate_matches.append({
                        "new_function": f"{new_f.file}:{new_f.name}",
                        "existing_function": f"{existing_f.file}:{existing_f.name}",
                        "similarity_score": round(sim, 2)
                    })

                    findings.append(ModuleFinding(
                        module="Duplicate & Reuse Detection",
                        severity=Severity.ERROR if sim >= 0.85 else Severity.WARNING,
                        file=new_f.file,
                        line=new_f.line,
                        message=(
                            f"Redundant Implementation Detected: Function '{new_f.name}' is "
                            f"{int(sim * 100)}% similar to existing function '{existing_f.name}' in '{existing_f.file}'."
                        ),
                        suggestion=(
                            f"Reuse existing logic: import '{existing_f.name}' from '{existing_f.file}' "
                            f"instead of re-implementing it. Existing doc: '{existing_f.docstring or 'N/A'}'."
                        )
                    ))

        metrics: Dict[str, Any] = {
            "duplicate_count": len(duplicate_matches),
            "duplicates": duplicate_matches,
            "threshold_configured": policy.duplicate_similarity_threshold
        }

        return findings, metrics

    def _compute_similarity(self, func_a: ParsedFunction, func_b: ParsedFunction) -> float:
        """
        Computes similarity over AST structure, token set, and function semantics.
        """
        tokens_a = set(t.lower() for t in func_a.ast_tokens)
        tokens_b = set(t.lower() for t in func_b.ast_tokens)

        if not tokens_a or not tokens_b:
            return 0.0

        intersection = len(tokens_a.intersection(tokens_b))
        union = len(tokens_a.union(tokens_b))
        jaccard = intersection / float(union) if union > 0 else 0.0

        name_match = 1.0 if func_a.name.lower() == func_b.name.lower() else 0.0
        arg_match = len(set(func_a.args).intersection(set(func_b.args))) / float(max(len(func_a.args), len(func_b.args), 1))

        # Balanced similarity calculation
        combined_score = (0.5 * jaccard) + (0.3 * name_match) + (0.2 * arg_match)
        if name_match == 1.0 and jaccard > 0.4:
            combined_score = max(combined_score, 0.85)

        return min(combined_score, 1.0)
