import { expect, test } from "vitest";
import { matchRequests } from "@/queue/matcher";
import type { Agent, OpsRequest } from "@/queue/model";

const agent = (id: string, skills: Agent["skills"], capacityPoints: number): Agent => ({
  id,
  name: id,
  skills,
  capacityPoints,
});

const request = (id: string, extra: Partial<OpsRequest> = {}): OpsRequest => ({
  id,
  title: `Request ${id}`,
  priority: 2,
  createdAt: "2026-11-10T09:00:00Z",
  skill: "api",
  effortPoints: 1,
  assignedAgentId: null,
  unassignedReason: null,
  ...extra,
});

test("marks no_matching_skill when nobody has the skill", () => {
  const plan = matchRequests([agent("A1", ["api"], 5)], [request("R1", { skill: "security" })]);
  expect(plan).toEqual([{ id: "R1", reason: "no_matching_skill" }]);
});

test("marks no_capacity when the skill exists but nobody has room", () => {
  const agents = [agent("A1", ["api"], 2), agent("A2", ["ui"], 5)];
  const plan = matchRequests(agents, [request("R1", { effortPoints: 3 })]);
  expect(plan).toEqual([{ id: "R1", reason: "no_capacity" }]);
});

test("an exact fit is allowed", () => {
  const plan = matchRequests([agent("A1", ["api"], 3)], [request("R1", { effortPoints: 3 })]);
  expect(plan).toEqual([{ id: "R1", agentId: "A1" }]);
});

test("picks the agent with the most room left", () => {
  const agents = [agent("A1", ["api"], 3), agent("A2", ["api"], 5)];
  expect(matchRequests(agents, [request("R1")])).toEqual([{ id: "R1", agentId: "A2" }]);
});

test("breaks a capacity tie with the lowest agent id", () => {
  const agents = [agent("A10", ["api"], 4), agent("A2", ["api"], 4)];
  expect(matchRequests(agents, [request("R1")])).toEqual([{ id: "R1", agentId: "A2" }]);
});

test("orders by priority, then createdAt, then id", () => {
  const requests = [
    request("R5", { priority: 3, createdAt: "2026-11-10T08:00:00Z" }),
    request("R4", { createdAt: "2026-11-10T09:00:00.500Z" }),
    request("R3"),
    request("R2"),
    request("R9", { priority: 1, createdAt: "2026-11-10T11:00:00Z" }),
  ];
  const order = matchRequests([agent("A1", ["api"], 9)], requests).map((d) => d.id);
  expect(order).toEqual(["R9", "R2", "R3", "R4", "R5"]);
});

test("existing assignments use up capacity and are left alone", () => {
  const requests = [request("R1", { assignedAgentId: "A1", effortPoints: 4 }), request("R2", { effortPoints: 2 })];
  expect(matchRequests([agent("A1", ["api"], 5)], requests)).toEqual([{ id: "R2", reason: "no_capacity" }]);
});
