import os
import json
import httpx
from typing import Optional, Dict, Any, List

# Google's rolling alias for the current Flash model (gemini-1.5-flash was retired in 2025).
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"

class AIService:
    """
    AI Integration Service for CodeGuardian (Paper Section III-C & IV-C).
    Interfaces with Groq API (ultra-fast LPU inference) as primary provider,
    with fallback to Gemini, OpenAI, or local heuristic analysis.
    """

    def __init__(self):
        self.gemini_api_key = os.getenv("GEMINI_API_KEY")
        self.openai_api_key = os.getenv("OPENAI_API_KEY")
        self.ollama_url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")

    def _get_groq_config(self) -> tuple[str, str]:
        """Retrieves configured Groq API key and model from policy store or env."""
        try:
            from app.store import context_store
            policy = context_store.get_policy()
            key = (policy.groq_api_key or os.getenv("GROQ_API_KEY") or "").strip()
            model = (policy.groq_model or "llama-3.1-8b-instant").strip()
            return key, model
        except Exception:
            return (os.getenv("GROQ_API_KEY") or "").strip(), "llama-3.1-8b-instant"

    def _get_gemini_key(self) -> str:
        """Retrieves configured Gemini API key from policy store or env."""
        try:
            from app.store import context_store
            policy = context_store.get_policy()
            return (policy.gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        except Exception:
            return (os.getenv("GEMINI_API_KEY") or "").strip()

    @property
    def active_provider(self) -> str:
        groq_key, groq_model = self._get_groq_config()
        if groq_key:
            return f"Groq LPU ({groq_model})"
        gemini_key = self._get_gemini_key()
        if gemini_key:
            return f"Google Gemini API ({GEMINI_MODEL})"
        if self.openai_api_key:
            return "OpenAI API"
        return "Heuristic / Offline AI Engine (Configure Groq or Gemini in Policy & Settings to activate live LLM)"

    def test_gemini(self, api_key: str) -> Dict[str, Any]:
        """Tests live Google Gemini API connectivity."""
        if not api_key:
            return {"ok": False, "message": "Gemini API key cannot be empty"}
        try:
            url = GEMINI_URL.format(model=GEMINI_MODEL, key=api_key.strip())
            payload = {"contents": [{"parts": [{"text": "Respond with 'ok'"}]}]}
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(url, json=payload)
                if resp.status_code == 200:
                    return {"ok": True, "message": f"Successfully connected to Google Gemini ({GEMINI_MODEL})!"}
                else:
                    err_msg = resp.text
                    try:
                        err_json = resp.json()
                        err_msg = err_json.get("error", {}).get("message", resp.text)
                    except Exception:
                        pass
                    return {"ok": False, "message": f"Gemini Error ({resp.status_code}): {err_msg}"}
        except Exception as e:
            return {"ok": False, "message": f"Connection error: {str(e)}"}

    def list_models(self, api_key: str) -> Dict[str, Any]:
        """Queries the live Groq API to return all active models accessible by this key."""
        if not api_key:
            return {"ok": False, "message": "Groq API key cannot be empty", "models": []}
        try:
            url = "https://api.groq.com/openai/v1/models"
            headers = {"Authorization": f"Bearer {api_key.strip()}"}
            with httpx.Client(timeout=10.0) as client:
                resp = client.get(url, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    # Filter out audio-only models (whisper) and sort
                    models = [
                        m["id"] for m in data.get("data", [])
                        if "whisper" not in m.get("id", "").lower()
                    ]
                    models.sort()
                    return {"ok": True, "models": models}
                else:
                    err_msg = resp.text
                    try:
                        err_json = resp.json()
                        err_msg = err_json.get("error", {}).get("message", resp.text)
                    except Exception:
                        pass
                    return {"ok": False, "message": f"Groq Error ({resp.status_code}): {err_msg}", "models": []}
        except Exception as e:
            return {"ok": False, "message": f"Connection error: {str(e)}", "models": []}

    def test_connection(self, api_key: str, model: str = "llama-3.3-70b-versatile") -> Dict[str, Any]:
        """Tests live Groq API connectivity with the given key."""
        if not api_key:
            return {"ok": False, "message": "Groq API key cannot be empty"}
        try:
            url = "https://api.groq.com/openai/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {api_key.strip()}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": model or "llama-3.3-70b-versatile",
                "messages": [{"role": "user", "content": "Respond with 'ok'"}],
                "max_tokens": 10
            }
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(url, headers=headers, json=payload)
                if resp.status_code == 200:
                    return {"ok": True, "message": f"Successfully connected to Groq with model '{model}'"}
                else:
                    err_msg = resp.text
                    try:
                        err_json = resp.json()
                        err_msg = err_json.get("error", {}).get("message", resp.text)
                    except Exception:
                        pass
                    return {"ok": False, "message": f"Groq Error ({resp.status_code}): {err_msg}"}
        except Exception as e:
            return {"ok": False, "message": f"Connection error: {str(e)}"}

    def semantic_review(self, code: str, filename: str) -> List[Dict[str, Any]]:
        """
        Uses LLM (Groq) for semantic defect detection, cross-checking static rules.
        """
        prompt = (
            f"You are the CodeGuardian AI Review Engine. Analyze the following code from '{filename}'.\n"
            "Identify semantic defects, security flaws, performance bugs, or edge-case oversights.\n"
            "Return findings as a strict JSON list of objects: [{\"line\": int, \"message\": str, \"severity\": \"WARNING\"|\"ERROR\", \"suggestion\": str}]\n"
            "Do not return markdown or explanations outside the JSON array.\n\n"
            f"Code:\n```python\n{code}\n```"
        )

        llm_response = self._call_llm(prompt)
        if llm_response:
            try:
                raw = llm_response.strip()
                if "```json" in raw:
                    raw = raw.split("```json")[1].split("```")[0].strip()
                elif "```" in raw:
                    raw = raw.split("```")[1].split("```")[0].strip()
                data = json.loads(raw)
                if isinstance(data, list):
                    return data
            except Exception:
                pass

        # Fallback offline semantic heuristic checks
        findings = []
        lines = code.splitlines()
        for idx, line in enumerate(lines, start=1):
            if "while True" in line and "break" not in code:
                findings.append({
                    "line": idx,
                    "severity": "WARNING",
                    "message": "Potential infinite loop without explicit break condition.",
                    "suggestion": "Ensure loop has terminating condition or timeout."
                })
            if "def " in line and any(pattern in line for pattern in ["=[]", "={}", "=set()"]):
                findings.append({
                    "line": idx,
                    "severity": "WARNING",
                    "message": "Dangerous mutable default argument in function signature.",
                    "suggestion": "Use None as default value and initialize inside function body."
                })
        return findings

    def generate_documentation(self, func_name: str, args: List[str], code: str) -> str:
        """
        Uses LLM (Groq) to draft comprehensive docstrings and module documentation.
        """
        prompt = (
            f"Generate a clean PEP-257 compliant docstring for this Python function '{func_name}'.\n"
            f"Include a one-line summary, parameter types/descriptions, and return value description.\n"
            f"Only return the raw docstring text enclosed in triple quotes.\n\n"
            f"Code:\n{code}"
        )

        llm_response = self._call_llm(prompt)
        if llm_response and '"""' in llm_response:
            # Extract docstring if wrapped
            clean = llm_response.strip()
            if clean.startswith("```"):
                clean = clean.split("```")[1]
                if clean.startswith("python"):
                    clean = clean[6:]
                clean = clean.strip()
            return clean

        # Heuristic docstring fallback
        args_doc = "\n".join([f"    :param {arg}: The {arg} input parameter" for arg in args if arg != "self"])
        readable_name = func_name.replace("_", " ").capitalize()
        if args_doc:
            return f'"""\n    {readable_name}.\n\n{args_doc}\n    :return: Processed result\n    """'
        return f'"""\n    {readable_name}.\n\n    :return: Processed result\n    """'

    def synthesize_remediation(self, findings_summary: str) -> Optional[str]:
        """
        Synthesizes an executive natural-language remediation guidance for the developer.
        """
        prompt = (
            "Summarize the following code governance findings into 2 concise, actionable remediation steps "
            f"for the pull request author:\n\n{findings_summary}"
        )
        return self._call_llm(prompt)

    def _call_llm(self, prompt: str) -> Optional[str]:
        """Dispatches prompt to configured LLM API (Groq as priority, then Gemini, OpenAI)."""
        # 1. Groq API
        groq_key, groq_model = self._get_groq_config()
        if groq_key:
            try:
                url = "https://api.groq.com/openai/v1/chat/completions"
                headers = {
                    "Authorization": f"Bearer {groq_key}",
                    "Content-Type": "application/json"
                }
                payload = {
                    "model": groq_model or "llama-3.3-70b-versatile",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.2
                }
                with httpx.Client(timeout=12.0) as client:
                    resp = client.post(url, headers=headers, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        return data["choices"][0]["message"]["content"]
            except Exception:
                pass

        # 2. Gemini API
        gemini_key = self._get_gemini_key()
        if gemini_key:
            try:
                url = GEMINI_URL.format(model=GEMINI_MODEL, key=gemini_key)
                payload = {"contents": [{"parts": [{"text": prompt}]}]}
                with httpx.Client(timeout=10.0) as client:
                    resp = client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        return data["candidates"][0]["content"]["parts"][0]["text"]
            except Exception:
                pass

        # 3. OpenAI API
        if self.openai_api_key:
            try:
                url = "https://api.openai.com/v1/chat/completions"
                headers = {"Authorization": f"Bearer {self.openai_api_key}"}
                payload = {
                    "model": "gpt-4o-mini",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.2
                }
                with httpx.Client(timeout=10.0) as client:
                    resp = client.post(url, headers=headers, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        return data["choices"][0]["message"]["content"]
            except Exception:
                pass

        return None

ai_service = AIService()
