import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import seed from "@/seed.json";
import { byQueueOrder, matchRequests, pointsLeft } from "./matcher";
import type { Agent, AssignmentSummary, NewRequest, OpsRequest } from "./model";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skills TEXT NOT NULL,
    capacityPoints INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    priority INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 3),
    createdAt TEXT NOT NULL,
    skill TEXT NOT NULL,
    effortPoints INTEGER NOT NULL CHECK (effortPoints BETWEEN 1 AND 5),
    assignedAgentId TEXT REFERENCES agents(id),
    unassignedReason TEXT
  );
`;

const INSERT_REQUEST = `
  INSERT INTO requests (id, title, priority, createdAt, skill, effortPoints)
  VALUES (@id, @title, @priority, @createdAt, @skill, @effortPoints)
`;

function inTransaction<T>(db: DatabaseSync, work: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function openDb(file: string) {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  inTransaction(db, () => {
    if (db.prepare("SELECT 1 FROM agents").get()) return;
    const addAgent = db.prepare("INSERT INTO agents VALUES (?, ?, ?, ?)");
    const addRequest = db.prepare(INSERT_REQUEST);
    for (const a of seed.agents) {
      addAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacityPoints);
    }
    for (const r of seed.requests) addRequest.run(r);
  });
  return db;
}

let shared: DatabaseSync | undefined;

export function getDb() {
  shared ??= openDb(process.env.DB_PATH ?? "data/quickops.db");
  return shared;
}

function readAgents(db: DatabaseSync): Agent[] {
  const rows = db.prepare("SELECT * FROM agents ORDER BY id").all() as (Omit<Agent, "skills"> & {
    skills: string;
  })[];
  return rows.map((row) => ({ ...row, skills: JSON.parse(row.skills) }));
}

export function listRequests(db: DatabaseSync) {
  const rows = db.prepare("SELECT * FROM requests").all() as OpsRequest[];
  return rows.sort(byQueueOrder);
}

export function listAgents(db: DatabaseSync) {
  const agents = readAgents(db);
  const left = pointsLeft(agents, listRequests(db));
  return agents.map((a) => ({ ...a, remainingPoints: left.get(a.id)! }));
}

export function createRequest(db: DatabaseSync, input: NewRequest) {
  return inTransaction(db, () => {
    const { next } = db
      .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 2) AS INTEGER)), 100) + 1 AS next FROM requests")
      .get() as { next: number };
    const id = `R${next}`;
    db.prepare(INSERT_REQUEST).run({ ...input, id, createdAt: new Date().toISOString() });
    return db.prepare("SELECT * FROM requests WHERE id = ?").get(id) as OpsRequest;
  });
}

export function runAssignment(db: DatabaseSync) {
  return inTransaction(db, () => {
    const save = db.prepare(
      "UPDATE requests SET assignedAgentId = ?, unassignedReason = ? WHERE id = ? AND assignedAgentId IS NULL",
    );
    const summary: AssignmentSummary = { assignedCount: 0, unassigned: [] };

    for (const decision of matchRequests(readAgents(db), listRequests(db))) {
      if ("agentId" in decision) {
        save.run(decision.agentId, null, decision.id);
        summary.assignedCount++;
      } else {
        save.run(null, decision.reason, decision.id);
        summary.unassigned.push(decision);
      }
    }
    return summary;
  });
}
