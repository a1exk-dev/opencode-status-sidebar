# AGENTS.md

### System design

- For each system design decision, examine SOLID. Use composition, not inheritance.
- Design the code and its tests for standard use, and for the failures that production inputs, dependencies, or code paths can cause. Do not design for failures that only test code can cause.

## Agent skills

### Issue tracker

Issues are GitHub issues in `a1exk-dev/opencode-status-sidebar`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles, each label named as its role (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. Before you explore the code or close a decision ticket, read `docs/agents/domain.md`.

## Before you write text that a human reads

- Before you write text that a human reads, use the Skill tool to load the human-communication Skill. This text includes chat messages, questions, reports, code comments, and documents for persons. If your platform has no Skill tool, read `.agents/skills/human-communication/SKILL.md`.

## After a merge into `develop` or a `release/*` branch

- Close each issue that the pull request completes, because GitHub obeys `Closes #<number>` only on the default branch `main`. In the closing comment, link the pull request: `gh issue close <number> --comment "Merged in <pull request URL>"`.
