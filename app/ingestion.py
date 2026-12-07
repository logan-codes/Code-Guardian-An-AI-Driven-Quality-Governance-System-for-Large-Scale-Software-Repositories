import ast
from typing import List, Tuple, Dict, Any
from app.models import CodeFile, ParsedFunction, ModuleFinding, Severity

class RepositoryParser:
    """
    Module 1: Code Ingestion and Repository Parsing.
    Parses affected files into Abstract Syntax Trees (AST) and extracts
    structural details (functions, arguments, docstrings, tokens, and imports).
    """

    @staticmethod
    def parse_file(file: CodeFile) -> Tuple[List[ParsedFunction], List[str], List[ModuleFinding]]:
        """
        Parses a single file. Returns (functions, imports, syntax_findings).
        """
        findings: List[ModuleFinding] = []
        functions: List[ParsedFunction] = []
        imports: List[str] = []

        try:
            tree = ast.parse(file.content, filename=file.filename)
        except SyntaxError as e:
            findings.append(ModuleFinding(
                module="Code Ingestion & Parsing",
                severity=Severity.ERROR,
                file=file.filename,
                line=e.lineno or 1,
                message=f"Syntax Error: {e.msg}",
                suggestion="Fix syntax error before committing."
            ))
            return functions, imports, findings

        lines = file.content.splitlines()

        for node in ast.walk(tree):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        imports.append(alias.name)
                elif isinstance(node, ast.ImportFrom) and node.module:
                    imports.append(node.module)

            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                func_name = node.name
                docstring = ast.get_docstring(node)
                args = [a.arg for a in node.args.args]

                # Extract line slice for raw code
                start_line = node.lineno - 1
                end_line = getattr(node, 'end_lineno', node.lineno)
                raw_code = "\n".join(lines[start_line:end_line]) if lines else ""

                # Collect AST node tokens for similarity checking
                tokens = []
                for sub in ast.walk(node):
                    tokens.append(type(sub).__name__)
                    if isinstance(sub, ast.Name):
                        tokens.append(sub.id.lower())

                functions.append(ParsedFunction(
                    name=func_name,
                    file=file.filename,
                    line=node.lineno,
                    args=args,
                    docstring=docstring,
                    ast_tokens=tokens,
                    raw_code=raw_code
                ))

        return functions, imports, findings
