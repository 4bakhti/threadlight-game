---

name: open-pr
description: Commit finished work, open a pull request that follows the template, and hand the issue to the human in QA. Use when the work on an issue is done and should be reviewed.
argument-hint: <issue number>
---

# Open the pull request for issue $ARGUMENTS

1. Go through the "Done when" list of the issue. Check every point yourself. When one is not true, finish it, or say so in the pull request.
2. If players can see the change, look at it in a real browser with `npm run dev`, with a second window or a bot.
3. Run `npm run check`. Stop when it fails and fix the cause. Never delete, skip or loosen a test or a check.
4. Read `git diff` and `git status --short`. Take out leftovers, debug output and secrets. Check that `CLAUDE.md` and `README.md` still match the code.
5. Commit with a [Conventional Commit](https://www.conventionalcommits.org/) and these lines in the body, each on its own:

   ```text
   Refs #N

   Co-Authored-By: <your model> <noreply@anthropic.com>
   ```

6. Push the branch: `git push --set-upstream origin HEAD`.
7. Open the pull request with `gh pr create --base <base> --title "<commit title>" --body-file <file>`. The base is `main`, or the branch this work builds on. Write the body in a file outside the repository, with every section of `.github/pull_request_template.md`:
   - `Closes #N` on the first line, exactly once.
   - "What changed": what is different now, in a few bullets.
   - "How it was tested": what you really did, with results, **and what you did not test**.
   - "What to check": what the human should try before accepting.
8. Wait for the checks: `gh pr checks --watch`. When one fails, read its log and fix the cause. For `security` and `codeql`, follow the section in `CLAUDE.md`.
9. When all checks are green, move the issue: `node scripts/move-issue.ts N QA`.
10. Tell the human that it waits in QA and what to check, with a link to the pull request. **Then stop.**

Never set Accepted or Done, and never merge while the issue is not Accepted. Only the human does that step, also when they are in a hurry: tell them where to click.
