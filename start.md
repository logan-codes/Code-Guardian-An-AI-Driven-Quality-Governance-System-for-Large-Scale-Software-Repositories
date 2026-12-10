# How to Start CodeGuardian

CodeGuardian has two parts:

| Part | Technology | Address |
|---|---|---|
| Backend (API) | Python · FastAPI | http://127.0.0.1:8000 (API docs: http://127.0.0.1:8000/docs) |
| Frontend (UI) | React · Vite | **http://localhost:5173** ← open this in your browser |

---

## 1. Requirements (install once)

- **Python 3.10 or newer.** Check with `python --version`.
- **Node.js 18 or newer** (includes npm). Check with `node -v`.
- **Windows PowerShell**, to use the quick-start script.

## 2. First-time setup (once per computer)

Open **PowerShell** in the project folder and run:

```powershell
# Backend: create a virtual environment and install packages
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt

# Frontend: install packages
cd frontend
npm install
cd ..
```

> On this laptop, setup is already done (`.venv` and `frontend/node_modules` exist). Skip to step 3.

## 3. Start the app (quick way)

From the project folder:

```powershell
.\start.ps1
```

This does three things:
1. It stops any old backend still using port 8000.
2. It starts the **backend** in a separate window.
3. It starts the **frontend** in the current window.

Then open **http://localhost:5173** in your browser.

> If PowerShell blocks the script with *"running scripts is disabled"*, run this once, then try again:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
> ```

## 4. Start the app (manual way, two terminals)

**Terminal 1, backend:**
```powershell
.\.venv\Scripts\python.exe run.py
```

**Terminal 2, frontend:**
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173**.

## 5. Check that it works

- The bottom-left of the sidebar shows a green **API Online** dot.
- The **Dashboard** loads without an error box.

If you see **API Offline** or *"Cannot reach the CodeGuardian API"*:
1. Make sure the backend window is still open and shows no error.
2. Click **Retry** on the page.

## 6. Demo script for the review (about 5 minutes)

Open the **Submit PR** page and click each scenario button at the top, then **🛡️ Evaluate Quality Gate**.

| Step | Click | Expected result |
|---|---|---|
| 1 | ✅ **Valid Feature** → Evaluate | **PASS**: no findings. Click **🚀 Merge**. |
| 2 | ⚠️ **Missing Docs** → Evaluate | **REVIEW**: missing docstring warning. |
| 3 | **+ Insert Into Code** (right panel) → Evaluate | **PASS**: the docstring is now inside the function. Click **Merge**. |
| 4 | 🚫 **Security Flaw** → Evaluate | **FAIL**: unsafe `eval()` and low coverage. Merge is blocked. |
| 5 | 🔁 **Redundant Logic** → Evaluate | **FAIL**: duplicates the existing `calculate_discount`. |

Then show the other pages:
- **Dashboard**: totals and recent evaluations.
- **Merge Gate Status**: click a row to open the full report (Overview, Findings, Docs and Remediation tabs).
- **Generated Docs**: auto-generated docstrings.
- **Repo Context**: indexed functions and the merge/commit log.
- **Policy & Settings**: change a threshold, click **Save**, then evaluate again.

## 7. Reset before the review

Do a practice run, then get a clean state:

1. **Clear old reports:** stop the backend (close its window or press `Ctrl+C`) and start it again. Reports are kept in memory, so a restart clears them.
2. **Reset the sample repository:** on **Repo Context**, click **🔄 Reset Dummy Repo**, or use the 🔄 icon in the Submit PR file explorer.

## 8. Optional: live AI (Groq or Gemini)

Without an API key, CodeGuardian runs in **Heuristic mode**. Every feature still works offline.

To use a live LLM:
1. Open **Policy & Settings**.
2. Paste a **Groq** key (free at console.groq.com/keys) or a **Gemini** key (free at aistudio.google.com/app/apikey).
3. Click **Test … Connection**, then **Save Policy & Settings**.

> Don't type a real API key while the screen is being shown to an audience.

## 9. Stopping the app

- **Frontend:** press `Ctrl+C` in its terminal.
- **Backend:** close its window, or press `Ctrl+C` in it.

## 10. Troubleshooting

| Problem | Solution |
|---|---|
| `Python virtualenv not found` | Run the step 2 backend commands. |
| `npm` or `vite` not found | Run `npm install` inside the `frontend` folder. |
| Port 8000 already in use | `start.ps1` stops the old process automatically. Or close the old backend window. |
| Port 5173 already in use | Close the other terminal running `npm run dev`. |
| Page shows "Report not found" | The backend was restarted, so reports were cleared. Evaluate the PR again. |
| Gemini test fails | Check the key. You can also set another model: `$env:GEMINI_MODEL = "gemini-2.5-flash"` before starting the backend. |
