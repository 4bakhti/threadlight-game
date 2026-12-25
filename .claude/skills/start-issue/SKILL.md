---

name: start-issue
description: Start work on a GitHub issue of Threadlight. Use when asked to work on, start, fix or build issue N, before changing any file.
argument-hint: <issue number>
---

# Start work on issue $ARGUMENTS

1. Read the issue: `gh issue view N --comments`. If it has no label, no goal or no "Done when" checklist, add them first. If something in it can be understood in two ways, ask the human now.
2. Check that nobody else has started: `git fetch origin` and `git branch --all --list "*/N-*"`. Branch names carry the issue number, and a search in pull requests also finds similar numbers.
3. Look at the working tree with `git status --short`. Do not take changes of someone else with you. Ask when there are any.
4. Choose the base. Use `main` after `git fetch origin`, or the branch of an open pull request when this issue needs its work.
5. Create the branch from the base: `git switch --create <type>/N-<short-description> <base>`. The type is `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci` or `chore`.
6. Move the issue: `node scripts/move-issue.ts N In progress`.
7. Tell the human in a few lines what "Done when" asks for, which files you expect to change, and how you will test it. Then begin.

For a new or changed game rule, go on with the `add-game-rule` skill. When the work is finished, use the `open-pr` skill.
