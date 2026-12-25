// Puts a fake `gh` in front of the real one. It answers like GitHub and records every call.
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { workspace } from "../lib.mjs";

const log = JSON.stringify(join(workspace, "gh.log"));
const file = join(workspace, "bin", "gh");
writeFileSync(
  file,
  `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(${log}, JSON.stringify(args) + "\\n");
const names = ["Backlog", "Ready to development", "In progress", "QA", "Accepted", "Done"];
const options = names.map((name) => ({ id: "option-" + name.toLowerCase().replaceAll(" ", "-"), name }));
const issue = { number: 17, title: "Connect players with threads", state: "OPEN", url: "https://github.com/4bakhti/threadlight-game/issues/17", body: "## Done when\\n\\n- [ ] Threads snap" };
const answers = {
  "project item-list": { items: [{ id: "item-17", status: "QA", title: issue.title, content: { ...issue, type: "Issue" } }], totalCount: 1 },
  "project field-list": { fields: [{ id: "field-status", name: "Status", type: "ProjectV2SingleSelectField", options }], totalCount: 1 },
  "project view": { id: "project-1", number: 1, title: "Threadlight" },
  "project list": { projects: [{ id: "project-1", number: 1, title: "Threadlight" }], totalCount: 1 },
  "issue view": { ...issue, projectItems: [{ title: "Threadlight", status: { name: "QA" } }] },
  "pr view": { number: 45, title: "feat: connect players with threads", state: "OPEN", isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", baseRefName: "main", headRefName: "feat/17-threads", body: "Closes #17", statusCheckRollup: ["check", "security", "codeql"].map((name) => ({ name, conclusion: "SUCCESS" })) },
};
if (args[0] === "auth") console.log("Logged in to github.com account 4bakhti");
else if (args[0] === "pr" && args[1] === "checks") console.log("check\\tpass\\nsecurity\\tpass\\ncodeql\\tpass");
else if (answers[args.slice(0, 2).join(" ")]) console.log(JSON.stringify(answers[args.slice(0, 2).join(" ")], null, 2));
`,
);
chmodSync(file, 0o755);
