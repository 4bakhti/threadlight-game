import { execFileSync } from "node:child_process";
import { agentStatus } from "./statuses.ts";

// Moves an issue on the project board: node scripts/move-issue.ts 17 QA
const OWNER = "4bakhti";
const PROJECT = "1";

function gh(...args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8" });
}

interface Field {
  id: string;
  name: string;
  options?: { id: string; name: string }[];
}

interface Item {
  id: string;
  status?: string;
  content: { number?: number; type?: string };
}

const [number, ...words] = process.argv.slice(2);
const issue = Number(number);
const status = agentStatus(words.join(" "));
if (!Number.isInteger(issue) || issue < 1) throw new Error("Use: move-issue.ts <issue> <status>");

const common = ["--owner", OWNER, "--format", "json"];
const project: { id: string } = JSON.parse(gh("project", "view", PROJECT, ...common));
const { fields }: { fields: Field[] } = JSON.parse(gh("project", "field-list", PROJECT, ...common));
const list = gh("project", "item-list", PROJECT, ...common, "--limit", "500");
const { items }: { items: Item[] } = JSON.parse(list);

const field = fields.find((candidate) => candidate.name === "Status");
const option = field?.options?.find((candidate) => candidate.name === status);
const item = items.find(({ content }) => content.type === "Issue" && content.number === issue);
if (!field || !option) throw new Error(`The board has no status "${status}"`);
if (!item) throw new Error(`Issue #${issue} is not on the board. Add it to the project first.`);
if (item.status === "Accepted" || item.status === "Done")
  throw new Error(`Issue #${issue} is ${item.status}. Only the human moves it from there.`);

const target = ["--id", item.id, "--project-id", project.id, "--field-id", field.id];
gh("project", "item-edit", ...target, "--single-select-option-id", option.id);
console.log(`Issue #${issue}: ${item.status ?? "no status"} -> ${status}`);
