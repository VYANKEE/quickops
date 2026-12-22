import type { Agent, OpsRequest, UnassignedReason } from "./model";

type Decision =
  | { id: string; agentId: string }
  | { id: string; reason: UnassignedReason };

function compareIds(a: string, b: string) {
  return a.localeCompare(b, "en", { numeric: true });
}

export function byQueueOrder(a: OpsRequest, b: OpsRequest) {
  return (
    a.priority - b.priority ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    compareIds(a.id, b.id)
  );
}

export function pointsLeft(agents: Agent[], requests: OpsRequest[]) {
  const left = new Map(agents.map((a) => [a.id, a.capacityPoints]));
  for (const r of requests) {
    if (r.assignedAgentId) {
      left.set(r.assignedAgentId, left.get(r.assignedAgentId)! - r.effortPoints);
    }
  }
  return left;
}

export function matchRequests(agents: Agent[], requests: OpsRequest[]) {
  const left = pointsLeft(agents, requests);
  const team = [...agents].sort((a, b) => compareIds(a.id, b.id));
  const waiting = requests.filter((r) => !r.assignedAgentId).sort(byQueueOrder);
  const decisions: Decision[] = [];

  for (const { id, skill, effortPoints } of waiting) {
    const skilled = team.filter((a) => a.skills.includes(skill));
    let pick: Agent | undefined;

    for (const agent of skilled) {
      const free = left.get(agent.id)!;
      if (free < effortPoints) continue;
      if (!pick || free > left.get(pick.id)!) pick = agent;
    }

    if (pick) {
      left.set(pick.id, left.get(pick.id)! - effortPoints);
      decisions.push({ id, agentId: pick.id });
    } else {
      decisions.push({ id, reason: skilled.length ? "no_capacity" : "no_matching_skill" });
    }
  }
  return decisions;
}
