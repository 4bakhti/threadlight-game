import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { conflictLines } from "./conflicts.ts";

// Fails when a tracked file still contains the markers of a half-resolved merge.
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0");
const found = files
  .filter((file) => file && existsSync(file))
  .flatMap((file) => conflictLines(readFileSync(file, "utf8")).map((line) => `${file}:${line}`));

if (found.length > 0) {
  console.error(`Merge conflict markers are left in:\n  ${found.join("\n  ")}`);
  console.error("Open each place, keep the right lines, and delete the markers.");
  process.exitCode = 1;
}
