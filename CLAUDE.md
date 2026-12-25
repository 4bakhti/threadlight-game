# Threadlight: rules for agents and people

This file is the single source of truth for working in this repository.

## When the security check fails

The `security` and `codeql` jobs run on every pull request (`.github/workflows/security.yml`).

1. Read the job log and find the package, file or line it names.
2. Fix the cause: update the package, remove the secret, or change the code.
3. If a secret was committed, stop and tell the human at once. It has to be revoked, because deleting it in a new commit leaves it in the history.
4. If a finding is a false alarm, explain why in the pull request and let the human decide.

Never silence it. Do not lower the audit level, add an ignore rule, skip a job or remove a scan to get a green check.
