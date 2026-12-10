# CodeGuardian: UI Update Notes

These notes list the changes made to get CodeGuardian ready for the college review. The goal was a UI with no visible
flaws and a demo flow that works reliably. The architecture was not changed.

All changes were tested in a real browser (headless Microsoft Edge at 1366×768) and through the API. No JavaScript
errors came up.

> **Latest update:** the whole UI was then redesigned with a modern look, a dark/light theme toggle, dashboard charts,
> a collapsible sidebar, skeleton loaders and toast notifications. See **section 9** below. Where section 9 differs
> from sections 1–4 (for example, in-page messages are now toasts), section 9 is current.

---

## 1. Stability fixes (things that could break during a demo)

| Problem before                                                                       | Fix                          |
| ------------------------------------------------------------------------------------ | ---------------------------- |
| If the backend was down or a request failed, pages showed a loading spinner forever. | Every page now shows a clear |
error message with a **Retry** button. Page: Dashboard, Merge Gate Status, PR Detail, Generated Docs, Repo Context,
Policy & Settings. |
| Opening a PR link that did not exist (for example after a backend restart) spun forever. | A **"Report not found"**
page appears, with buttons back to Merge Status and Submit PR. |
| Evaluating the same PR twice added a duplicate row and gave React duplicate-key warnings. | Re-evaluating a PR now
**replaces** its previous report (backend: `app/store.py`). |
| Evaluating a passing PR added its functions to the code index **before** merging, which polluted Repo Context. |
Functions are now indexed **only when the PR is merged** (backend: `app/orchestrator.py`). |
| Remediation suggestions could repeat, because the duplicate check never matched. | Duplicate remediation steps are now
removed correctly (`app/orchestrator.py`). |
| Gemini integration called `gemini-1.5-flash`, which Google has retired. | It now uses Google's `gemini-flash-latest`
alias. The model can be overridden with the `GEMINI_MODEL` environment variable (`app/ai_service.py`). |

## 2. Submit PR (the IDE page)

- **Insert Into Code** now inserts the generated docstring **inside the right function, in the right file**, with
correct indentation. Before, it pasted the text at the bottom of whichever file was open.
- It handles signatures that span several lines and methods inside classes.
- It refuses to insert when the function already has a docstring.
- **Merge is safe.** If the code is edited after an evaluation, a warning says *"The code changed since this
evaluation"* and the Merge button is disabled until you evaluate again.
- **Only real changes count.** Opening a repository file just to read it no longer adds it to the PR. The list *"Changes
in this PR"* shows each file as **A** (added) or **M** (modified).
- **PR details can now be edited:** Author, Branch, Coverage % and Commit history. Before, only the scenario buttons
could set them.
- The **active scenario button** (Valid Feature / Missing Docs / Security Flaw / Redundant Logic) is highlighted.
- Each scenario gets a **new PR ID**, and so does **Start Next PR** after a merge.
- After a merge there are **View Repo Memory** and **Start Next PR** buttons, and the changes list clears.
- The **FAIL** state shows a clear *"Merge blocked by policy"* message.
- The coverage box shows the **real policy minimum** instead of a fixed "80%".
- **Editor:**
- Line numbers now scroll with the code.
- The **Tab** key indents (4 spaces).
- The language label follows the file type.
- Spell-check is turned off.
- **New File** opens an existing file instead of overwriting it.
- Pop-up `alert()` boxes were replaced with messages inside the page.
- The three columns resize to fit laptop screens.

## 3. Other pages

- **Dashboard**
- *AI Engine* now shows **Google Gemini** when only a Gemini key is set (before, it said "Heuristic Mode").
- Coverage colours follow the policy threshold.
- **Merge Gate Status**
- The column that showed the gate summary was wrongly labelled "Commit Message"; it is now **"Gate Summary"**.
- Coverage colours follow each report's own threshold.
- The table scrolls sideways on narrow screens instead of cutting off columns.
- **PR Detail**
- Coverage colour uses the report's own threshold.
- Empty Docs and Remediation tabs show a proper message.
- **Generated Docs**
- **Copy Docstring** now shows a "✓ Copied" confirmation.
- Unused dead code was removed.
- **Repo Context**
- Resetting the repo shows a message on the page (no pop-up), and the button shows "Resetting…".
- Expanded functions stay open correctly while you search.
- **Policy & Settings**
- A **"You have unsaved changes"** warning appears after edits.
- A visible error appears if saving fails.
- The misleading text *"Settings take effect immediately"* was corrected; changes apply after **Save**.
- **Reset Policy Thresholds** now resets only the thresholds and **keeps your API keys**.
- Outdated Gemini text was updated.
- **Sidebar:** the *API Online / Offline* indicator now refreshes every 15 seconds (before, it was checked only once).

## 4. Accessibility and polish

- A visible focus outline appears when navigating with the keyboard; it had been turned off for every button.
- These can now be used with the keyboard (**Enter / Space**):
- table rows and filter cards
- file-tree items and file chips
- editor tabs
- expandable function cards
- Policy toggles are proper **switches** for screen readers.
- Editor tabs use real buttons to close.
- Disabled buttons show a "not allowed" cursor.

## 5. Project setup

- **`requirements.txt`** was added. `start.ps1` already referred to it, but it did not exist. It contains `fastapi`,
`uvicorn`, `httpx` and `pydantic`.
- **`.gitignore`** was added at the project root, for `.venv/`, `__pycache__/` and `*.pyc`.
- **`frontend/dist`** was rebuilt with the new UI.
- A shared API helper in `frontend/src/api.js` gives every request the same error handling. The unused functions
`saveRepoFile` and `deleteRepoItem` were removed.

## 6. Files changed

**Frontend:**
- `frontend/src/api.js`
- `frontend/src/index.css`
- `frontend/src/components/Layout.jsx`
- `frontend/src/components/ui.jsx`
- `frontend/src/pages/Dashboard.jsx`
- `frontend/src/pages/SubmitPR.jsx`
- `frontend/src/pages/MergeStatus.jsx`
- `frontend/src/pages/PRDetail.jsx`
- `frontend/src/pages/GeneratedDocs.jsx`
- `frontend/src/pages/RepoContext.jsx`
- `frontend/src/pages/PolicySettings.jsx`
- `frontend/dist/*` (rebuilt)

**Backend:**
- `app/ai_service.py`
- `app/orchestrator.py`
- `app/store.py`

**New files:** `requirements.txt`, `.gitignore`, `update.md`, `start.md`

**Added in the UI redesign (section 9):** `frontend/index.html`, `frontend/src/App.jsx`,
`frontend/src/theme.js`, `frontend/src/components/icons.jsx`, `frontend/src/components/charts.jsx`,
`frontend/src/components/Toast.jsx`

## 7. Verified demo results

| Scenario          | Result                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| ✅ Valid Feature   | **PASS**                                                                                           |
| ⚠️ Missing Docs    | **REVIEW** → *Insert Into Code* → re-evaluate → **PASS** → merge succeeds, indexed functions go up |
| 🚫 Security Flaw   | **FAIL** (unsafe `eval()`, low coverage, TDD), merge blocked                                       |
| 🔁 Redundant Logic | **FAIL** (duplicate of existing `calculate_discount`)                                              |

## 8. Known limitations (not changed)

- **Reports and policy are stored in memory.** Restarting the backend clears them. Only repository files and merge
history are saved to disk.
- **API keys are sent back by `GET /api/policy`.** They stay hidden unless **Show Key** is clicked, but avoid entering a
real key in front of an audience.
- **Some items from the design brief (`CLAUDE.md`) are still future work:**
- PostgreSQL storage
- the `codeguardian.yml` policy file
- confidence scores on findings
- turning modules on and off
- embedding-based duplicate detection
- Docker and CI webhook integration
---

## 9. UI redesign: modern theme, charts and responsive layout

The whole frontend was restyled into one shared design system. Page logic and API calls are unchanged, and **no new
npm packages** were added: the icons and charts are hand-written SVG.

Checked in headless Chrome: every page in both themes, at desktop (1440px and 1280px) and phone (390px) widths, with
the sidebar collapsed, with the mobile menu open, and with a live evaluation showing a toast. `npm run build` passes.

### Design system (`frontend/src/index.css`)

- Colour tokens for a **dark** and a **light** theme, with an indigo-to-violet accent and softer pass/review/fail colours.
- About 380 inline style objects were replaced with shared classes: cards, buttons, badges, chips, tables, tabs,
  segmented filters, search fields with icons, alerts, switches, sliders, code blocks, coverage bars and skeletons.
- Hover effects now use CSS instead of JavaScript `onMouseEnter`.
- Animations are turned off when the OS asks for reduced motion.

### Theme toggle

- A sun/moon button in the top bar switches between dark and light. The choice is saved in `localStorage`
  (`frontend/src/theme.js`).
- On the first visit the theme follows the OS setting.
- A small script in `frontend/index.html` applies the saved theme before the page draws, so there is no flash of the
  wrong theme.

### Layout and navigation (`frontend/src/components/Layout.jsx`)

- Emoji nav icons are replaced with SVG icons (`components/icons.jsx`), grouped under **Overview / Workflow / Configure**.
- The active page has an accent bar.
- **Collapsible sidebar:** it shrinks to an icon rail and remembers the setting.
- **Phones (≤768px):** the sidebar becomes a slide-in drawer opened from a ☰ button. It closes on Esc, on a backdrop
  click or when you navigate.
- The **top bar** shows the page name, the AI-engine chip, a live API status dot, the theme toggle and an avatar.
- Layouts stack on narrow screens, and tables scroll sideways.

### Dashboard charts (`frontend/src/components/charts.jsx`)

- **Coverage trend:** a line chart of the last 12 evaluations. The policy's minimum coverage is a dashed line taken
  from the policy, not hard-coded, and points below it are red.
- **Gate decisions:** a ring chart of PASS / REVIEW / FAIL with the pass rate in the centre.
- **Findings per evaluation:** a bar chart coloured by gate decision.
- The stat cards have icons and a pass-rate figure.
- The policy snapshot uses on/off chips.
- Quick actions are buttons with icons.

### Skeleton loaders and toasts

- Full-page loading spinners are replaced with **skeleton placeholders** shaped like the page.
- A **toast system** (`components/Toast.jsx`) shows pop-ups in the bottom-right corner that close by themselves. They
  are read out by screen readers.
- Toasts confirm:
  - the gate decision after an evaluation
  - a merge
  - saving the policy
  - resetting policy thresholds
  - copying a docstring
  - resetting the repo
  - Submit PR file actions and errors

### Page updates

- **Merge Gate Status:**
  - clickable summary cards and a segmented filter with counts
  - a search field with an icon
  - coverage bars in the table and author avatars
  - **Bug fixed:** the filter-card highlight built an invalid colour (`var(--pass)22`), so it never showed.
- **PR Detail:** a large decision banner, tabs with counts, severity-coloured finding cards with suggestions, coverage
  bars, and numbered remediation steps.
- **Submit PR:**
  - The editor, file tree and tabs follow the theme.
  - Files and tabs have icons.
  - Scenario buttons use icons instead of emoji.
  - An animated pipeline checklist shows while an evaluation runs.
  - The panels stack on smaller screens.
- **Policy & Settings:** grouped cards with icons, styled switches and filled sliders, API-key fields with a key icon,
  and a summary panel that stays in view while you scroll.
- **Generated Docs / Repo Context:** stat cards, search fields with icons, themed code blocks, and a commit log with
  hash chips.

### Notes

- In light mode, code views and docstring blocks are light too. To keep code dark in both themes, change
  `--code-bg`, `--code-gutter`, `--code-text` and `--code-doc` in the light-theme block of `index.css`.
- `frontend/dist` was rebuilt with the new UI.
