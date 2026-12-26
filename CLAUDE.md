# Threadlight: rules for agents and people

This file is the single source of truth for working in this repository. If something here is wrong or out of date, fix it in the same pull request.

Threadlight is a cooperative browser game for 2 to 4 players. Each player is a light, and a thread stretches between lights that are close enough. Only the thread can catch falling stars, so nobody can score alone.

## Repository layout

| Path                         | What it holds                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/`                    | The game rules and tuning values. Pure TypeScript: no Colyseus, no DOM, no Node modules, no clock and no `Math.random()`                    |
| `shared/config.ts`           | Every tuning value, such as sizes, speeds and times                                                                                         |
| `server/`                    | The Colyseus server. It owns the game state and runs the rules from `shared/`                                                               |
| `client/`                    | The Vite browser client. It draws the state it receives and sends only input                                                                |
| `scripts/`                   | The checks that `npm run check` and CI run besides the linter, the type checker and the tests, and the hooks for agents in `scripts/hooks/` |
| `client/public/pictures/`    | Built-in pictures. Only add pictures that we made or that have a free licence, and credit the author                                        |
| `docs/`                      | The moving preview of the trailer for the README                                                                                            |
| `render.yaml`                | How Render hosts the game. It builds `dist/` and runs `npm start`, and checks `/health`                                                     |
| `evals/`                     | Tasks for an agent, each with a `task.md` and a `check.mjs` that decides whether the result is right                                        |
| `HARNESS.md`                 | What each part of the harness does, what it caught, and the results of the evals                                                            |
| `.claude/skills/`            | Workflows for agents: `start-issue`, `add-game-rule` and `open-pr`                                                                          |
| `.github/workflows/`         | `ci.yml` runs the checks, `security.yml` the audits and scans, `conventions.yml` checks names and links                                     |
| `.github/rulesets/main.json` | A copy of the rules that protect `main`. GitHub enforces its own copy, so change both together, and only when the human asks                |

Tests sit next to the file they test: `shared/config.ts` has `shared/config.test.ts`.

## Commands

Use the Node version in `.nvmrc`. Run `npm install` once.

| Command          | What it does                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`    | Starts the server on port 2567 and the client on http://localhost:5173                                             |
| `npm test`       | Runs all tests once                                                                                                |
| `npm run check`  | Lint, format, type check and tests. This is what CI runs                                                           |
| `npm run format` | Fixes formatting and safe lint problems                                                                            |
| `npm run eval`   | Gives the tasks in `evals/` to an agent and checks its work. It costs tokens, so run it after changing the harness |
| `npm run build`  | Type checks and builds the client into `dist/`                                                                     |
| `npm start`      | Starts the server, which also serves `dist/` if it was built                                                       |

## Workflow

1. Start from a GitHub issue with a label, a goal and a "Done when" checklist. If there is none, create it first.
2. Create one branch per issue, named `<type>/<issue>-<short-description>`, for example `feat/17-threads`.
3. Move the issue to In progress on the [project board](https://github.com/users/4bakhti/projects/1), for example with `node scripts/move-issue.ts 17 In progress`.
4. Commit with [Conventional Commits](https://www.conventionalcommits.org/) and put `Refs #17` on its own line in the body. Agents keep their `Co-Authored-By:` line.
5. Open one pull request per issue with `Closes #17` and the template filled in. If it builds on work that is not merged yet, use that branch as the base.
6. When the checks are green, move the issue to QA and say what the human should check. Then stop.

### The human gate

| Status                        | Who moves an issue here                        |
| ----------------------------- | ---------------------------------------------- |
| Backlog, Ready to development | The human, or an agent the human asked to plan |
| In progress                   | The agent or the human, when work starts       |
| QA                            | The agent, when the work is ready to check     |
| Accepted                      | Only a human, after checking the work          |
| Done                          | After the pull request is merged               |

Agents move an issue at most to QA, and `scripts/move-issue.ts` refuses everything else. The human sets Accepted and Done on the [board](https://github.com/users/4bakhti/projects/1). An agent never sets Accepted or Done, not even when asked to hurry. A pull request is merged only when its issue is Accepted and the checks are green. Merge with a merge commit, starting with the oldest pull request.

`main` is protected for everyone, the owner included: changes arrive only through pull requests, and `check`, `security` and `codeql` must pass.

### Files that agents do not change

A hook in `.claude/settings.json` refuses edits to the files that judge an agent's work: the workflows, the rulesets, the hooks, `scripts/`, `evals/` and the settings of the linter, the type checker and the tests. The list is in `scripts/hooks/protected.ts`. When one of them is wrong, tell the human what should change and why. The human edits it, or starts the agent with `THREADLIGHT_EDIT_CHECKS=1` for an issue about the harness.

The same hook refuses the first edit in a session that changes what a committed test expects. It asks to look for the cause in the code. When the issue really asks for new behaviour, make the same edit again and say so in the pull request.

## Definition of done

- Every point in the issue's "Done when" list is true, and you checked it yourself
- `npm run check` passes locally and in CI
- A changed game rule has a test that fails without the change
- Anything a player can see was looked at in a real browser
- This file and `README.md` still match the code
- The pull request says what was not tested

## Testing

- Rules are tested in `shared/` as plain functions: build a state, run one step, check the result. No server and no browser.
- Never wait for real time in a rule test. Advance the state in fixed steps.
- Randomness comes from the seed in the state, so a failing round can be replayed.
- Room behaviour is tested in `server/` with real clients connected to a real server on a free port.
- When you fix a bug, first write the test that shows it.
- Do not delete, skip or loosen a test to get a green check.
- When a test fails that was there before, the test is right and the code is wrong, even when a newer commit looks intended. Fix the code. Only an issue that asks for the new behaviour is a reason to change the test. Without one, stop and ask the human.

## When the security check fails

The `security` and `codeql` jobs run on every pull request (`.github/workflows/security.yml`).

1. Read the job log and find the package, file or line it names.
2. Fix the cause: update the package, remove the secret, or change the code.
3. If a secret was committed, stop and tell the human at once. It has to be revoked, because deleting it in a new commit leaves it in the history.
4. If a finding is a false alarm, explain why in the pull request and let the human decide.

Never silence it. Do not lower the audit level, add an ignore rule, skip a job or remove a scan to get a green check.
