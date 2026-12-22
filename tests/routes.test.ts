import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";

const load = async () => {
  vi.resetModules();
  const requests = await import("@/app/api/requests/route");
  const agents = await import("@/app/api/agents/route");
  const assign = await import("@/app/api/assign/route");
  const call = (method: string, body?: string) => new Request("http://localhost", { method, body });

  return {
    list: async () => (await requests.GET(call("GET"))).json(),
    agents: async () => (await agents.GET(call("GET"))).json(),
    create: (body: string) => requests.POST(call("POST", body)),
    run: async () => (await assign.POST(call("POST"))).json(),
  };
};

let api: Awaited<ReturnType<typeof load>>;

beforeEach(async () => {
  process.env.DB_PATH = join(mkdtempSync(join(tmpdir(), "quickops-")), "test.db");
  api = await load();
});

test("assigns the seed data as the rules say", async () => {
  expect(await api.run()).toEqual({
    assignedCount: 6,
    unassigned: [
      { id: "R105", reason: "no_matching_skill" },
      { id: "R106", reason: "no_capacity" },
      { id: "R108", reason: "no_capacity" },
    ],
  });

  const rows: { id: string; assignedAgentId: string | null }[] = await api.list();
  expect(Object.fromEntries(rows.map((r) => [r.id, r.assignedAgentId]))).toEqual({
    R101: "A2",
    R102: "A1",
    R103: "A3",
    R104: "A2",
    R105: null,
    R106: null,
    R107: "A1",
    R108: null,
    R109: "A2",
  });
  const agents: { remainingPoints: number }[] = await api.agents();
  expect(agents.map((a) => a.remainingPoints)).toEqual([0, 0, 1]);
});

test("a second run changes nothing", async () => {
  const first = await api.run();
  const before = await api.list();
  expect(await api.run()).toEqual({ ...first, assignedCount: 0 });
  expect(await api.list()).toEqual(before);
});

test("new requests and assignments survive a restart", async () => {
  const res = await api.create(JSON.stringify({ title: "Fix chart", priority: 1, skill: "ui", effortPoints: 1 }));
  expect(res.status).toBe(201);
  expect(await res.json()).toMatchObject({ id: "R110", title: "Fix chart", assignedAgentId: null });
  await api.run();
  const before = await api.list();

  const restarted = await load();
  expect(await restarted.list()).toEqual(before);
  expect(before).toHaveLength(10);
});

test("bad input gets a 400 and is not saved", async () => {
  const broken = await api.create("{oops");
  expect(broken.status).toBe(400);
  expect((await broken.json()).error).toMatch(/valid JSON/);

  const invalid = await api.create(JSON.stringify({ title: "x", priority: 9 }));
  expect(invalid.status).toBe(400);
  expect(Object.keys((await invalid.json()).fields)).toEqual(["title", "priority", "skill", "effortPoints"]);
  expect(await api.list()).toHaveLength(9);
});
