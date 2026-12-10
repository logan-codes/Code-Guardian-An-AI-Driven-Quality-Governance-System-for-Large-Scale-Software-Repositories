# CLAUDE.md — CodeGuardian

> Project brief for Claude Code. Source: the team's IEEE paper "CodeGuardian: An AI-Driven
> Quality Governance System for Large-Scale Software Repositories" (Phase I: design only).
> The current goal is **Phase II: build the system as designed and evaluate it.**

## 1. What this project is

CodeGuardian is an AI-driven **quality governance layer** that runs on top of a codebase.
On every commit or pull request it:

1. reviews the code (an LLM plus static-analysis rules),
2. enforces tests and TDD (coverage threshold, test-first check),
3. generates and syncs documentation (docstrings, module manuals, API reference),
4. detects duplicate or redundant code (embedding similarity) and recommends reuse,

and then returns a **merge-gate decision: PASS / FAIL / REVIEW**, with actionable
remediation feedback for the developer.

**Problem it solves:** in "vibe coding", AI agents lose project context once a repository
grows past their context window. They then write parallel duplicate implementations, skip
tests and docs, and technical debt piles up. CodeGuardian moves project awareness out of the
agent and into a **persistent Project Context and Rule Store**, and enforces good practice as
non-negotiable CI/CD gates.

## 2. Design principles (do not violate these)

1. **Externalised memory.** Project knowledge lives in the DB (code index, rules, history),
   not in any agent's context.
2. **Policy as configuration.** Thresholds, doc standards and TDD mandates come from a policy
   file that each team can tune. Nothing is hard-coded.
3. **Human in the loop.** Low-confidence findings become warn-only or REVIEW, never a hard
   FAIL. Developers can override the gate.
4. **Modularity.** Each module can be enabled, disabled or replaced on its own, behind a
   common interface.
5. **Cost and latency control.** Cache analysis of unchanged code segments (for example,
   keyed by content hash).

## 3. Architecture

```
Developer commit / PR
        │  (CI/CD trigger hook: GitHub Actions / GitLab CI webhook)
        ▼
[1] Code Ingestion & Repository Parsing ──┐
                                          ▼
[Project Context & Rule/Policy Store] ─► [2] AI Orchestration & Policy Engine
                                          │  (dispatches to modules 3–6 in parallel)
        ┌──────────────┬──────────────────┼──────────────────┐
        ▼              ▼                  ▼                  ▼
[3] AI Code     [4] Test Enforcement  [5] Documentation   [6] Duplicate/Reuse
    Review          & TDD Compliance      Generation          Detection
 (LLM + static)  (coverage threshold) (docstrings/manuals) (embedding similarity)
        └──────────────┴────────┬─────────┴──────────────────┘
                                ▼
        [7] Quality Dashboard & Report Aggregator ─► [8] Merge Gate (PASS/FAIL/REVIEW)
                                ▼
        [9] Feedback & remediation suggestions returned to the developer

Shared data layer (PostgreSQL): source-code index, policy/rule store, analysis results,
reports/artifacts, audit and activity logs.
```

### Module responsibilities

| # | Module | Input → Output |
|---|--------|----------------|
| 1 | Ingestion & Parsing | Commit/PR event → checks out the changes, parses changed files into an AST plus dependency links |
| 2 | Orchestration & Policy Engine | Loads the policy from the store, dispatches the change set to modules 3–6, aggregates the results |
| 3 | AI Code Review | LLM semantic review **cross-checked** against static rules (e.g. SonarQube, linters) → file- and line-level comments (defect / security / style) with a confidence score |
| 4 | Test Enforcement & TDD | Is new code covered by tests? Is coverage ≥ the threshold? If TDD is mandated, does the commit history show tests first? |
| 5 | Documentation Engine | Drafts or updates docstrings, module manuals and API references for new or changed code |
| 6 | Duplicate/Reuse Detection | Embeds new code and runs similarity search against the indexed codebase → "this duplicates X; reuse or refactor" |
| 7 | Dashboard & Aggregator | Trends in quality, coverage and doc completeness |
| 8 | Merge Gate | Blocking policy violation → FAIL; low-confidence findings → REVIEW (warn-only); otherwise PASS |
| 9 | Feedback | Remediation suggestions posted to the developer (PR comment / check run) |

### Per-commit algorithm

1. Parse the changed files and their dependencies into an AST.
2. Run the LLM semantic review with static-rule cross-checking.
3. Validate test coverage and TDD compliance against the policy.
4. Run embedding-based duplicate detection against the code index.
5. Draft and sync documentation.
6. Make the policy-based gate decision (PASS / FAIL / REVIEW).
7. Generate feedback and remediation suggestions.

## 4. Tech stack (from the SRS)

- **Backend:** Python and Node.js
- **DB:** PostgreSQL (project context, rules, analysis history); pgvector is a natural fit for embeddings
- **AI:** an LLM API for review, documentation and semantic analysis (use the latest Claude models)
- **Static analysis:** SonarQube Community Edition (plus language linters)
- **CI/CD:** GitHub Actions / GitLab CI, through a webhook trigger
- **Deploy:** Docker. Each module is containerised and exposes a REST API.
- **Dev:** VS Code and Git. Develop on Windows/Linux/macOS; deploy in Linux containers.
- **Budget:** about ₹2,100–₹5,200 per month (LLM API plus a small VM). Keep LLM calls lean and cached.

## 5. Policy file (to design)

A per-repository config, e.g. `codeguardian.yml`, containing at least:
- the modules enabled or disabled
- the minimum coverage threshold and whether TDD is mandated
- the documentation standard (docstring style, required sections)
- the duplicate-similarity threshold
- which finding severities block (FAIL) and which only warn (REVIEW)
- the confidence threshold below which findings fall back to warn-only

## 6. Phase II evaluation plan (build in the metrics from the start)

- (a) Test coverage, and the share of merged changes that come with tests
- (b) Duplicate-code rate with and without the reuse gate
- (c) Documentation completeness and faithfulness (multi-LLM-judge scoring, task-based evaluation)
- (d) Review usefulness and false-positive rate on findings assessed by developers

Future work: security-vulnerability scanning and more languages.

## 7. Working rules for Claude in this repository

- Build and test **one module at a time** behind a shared module interface, then integrate
  it through the orchestrator.
- Practise what the project preaches: write tests first (TDD), keep docs in sync, and reuse
  before you rewrite. Before adding a new function, search the repository for an existing one.
- Keep every threshold or rule in the policy file, never in code.
- Every finding carries: module, file, line, severity, confidence, message and suggested fix.
- Log every gate decision to the audit log.
- If the repository's current state differs from this brief, ask before restructuring.
