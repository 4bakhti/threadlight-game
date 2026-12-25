/** The only statuses an agent may set. Accepted and Done belong to the human. */
export const AGENT_STATUSES = ["In progress", "QA"] as const;

export type AgentStatus = (typeof AGENT_STATUSES)[number];

/** Finds the status that is meant, or explains why an agent may not set it. */
export function agentStatus(text: string): AgentStatus {
  const wanted = text.trim().toLowerCase();
  const status = AGENT_STATUSES.find((candidate) => candidate.toLowerCase() === wanted);
  if (!status)
    throw new Error(
      `An agent cannot set "${text}". It moves an issue to ${AGENT_STATUSES.join(" or ")}, and the human does the rest.`,
    );
  return status;
}
