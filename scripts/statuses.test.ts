import { expect, test } from "vitest";
import { agentStatus } from "./statuses.ts";

test("an agent can start an issue and hand it over", () => {
  expect([agentStatus("In progress"), agentStatus(" qa ")]).toEqual(["In progress", "QA"]);
});

test.each(["Accepted", "accepted", "Done", "Backlog", "Ready to development", ""])(
  "an agent cannot set %j",
  (status) => {
    expect(() => agentStatus(status)).toThrow(/human/);
  },
);
