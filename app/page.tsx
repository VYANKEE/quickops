"use client";

import { useCallback, useEffect, useState } from "react";
import { AddRequest } from "@/ui/AddRequest";
import { fetchJson } from "@/ui/fetchJson";
import type { Agent, AssignmentSummary, OpsRequest, UnassignedReason } from "@/queue/model";

const REASONS: Record<UnassignedReason, string> = {
  no_matching_skill: "No agent has this skill",
  no_capacity: "Not enough capacity",
};

function describe({ assignedCount, unassigned }: AssignmentSummary) {
  const parts = [`Assigned ${assignedCount} ${assignedCount === 1 ? "request" : "requests"}.`];
  for (const reason of ["no_matching_skill", "no_capacity"] as const) {
    const ids = unassigned.filter((u) => u.reason === reason).map((u) => u.id);
    if (ids.length) parts.push(`${REASONS[reason]}: ${ids.join(", ")}.`);
  }
  return parts.join(" ");
}

export default function QueuePage() {
  const [agents, setAgents] = useState<(Agent & { remainingPoints: number })[]>([]);
  const [requests, setRequests] = useState<OpsRequest[] | null>(null);
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [nextAgents, nextRequests] = await Promise.all([
        fetchJson<typeof agents>("/api/agents"),
        fetchJson<OpsRequest[]>("/api/requests"),
      ]);
      setAgents(nextAgents);
      setRequests(nextRequests);
      setError("");
    } catch (err) {
      setError(`Could not load the queue. ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function run() {
    setRunning(true);
    setNotice("");
    setError("");
    try {
      setNotice(describe(await fetchJson<AssignmentSummary>("/api/assign", { method: "POST" })));
      await refresh();
    } catch (err) {
      setError(`Assignment did not run. ${(err as Error).message}`);
    } finally {
      setRunning(false);
    }
  }

  const names = new Map(agents.map((a) => [a.id, a.name]));
  const visible = (requests ?? []).filter(
    (r) =>
      (priority === "all" || r.priority === Number(priority)) &&
      (status === "all" || (status === "assigned") === !!r.assignedAgentId),
  );

  return (
    <main>
      <header>
        <h1>QuickOps queue</h1>
        <button onClick={run} disabled={running || !requests}>
          {running ? "Assigning..." : "Run assignment"}
        </button>
      </header>

      <div role="status">{notice && <p className="notice good">{notice}</p>}</div>
      {error && (
        <p className="notice bad" role="alert">
          {error} <button className="link" onClick={refresh}>Reload queue</button>
        </p>
      )}

      <div className="columns">
        <section className="panel">
          <div className="filters">
            <label>
              Priority
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="all">All</option>
                <option value="1">1 (highest)</option>
                <option value="2">2</option>
                <option value="3">3 (lowest)</option>
              </select>
            </label>
            <label>
              Assignment
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">All</option>
                <option value="assigned">Assigned</option>
                <option value="unassigned">Unassigned</option>
              </select>
            </label>
            {requests && <span className="count">{visible.length} of {requests.length} shown</span>}
          </div>

          {!requests && !error && <p className="empty">Loading the queue...</p>}
          {requests && visible.length === 0 && <p className="empty">No requests match these filters.</p>}
          {visible.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Priority</th>
                  <th>Skill</th>
                  <th>Effort</th>
                  <th>Assignment</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td className="title"><span className="id">{r.id}</span> {r.title}</td>
                    <td data-label="Priority"><span className={`priority p${r.priority}`}>P{r.priority}</span></td>
                    <td data-label="Skill">{r.skill}</td>
                    <td data-label="Effort">{r.effortPoints}</td>
                    <td data-label="Assignment">
                      {r.assignedAgentId ? (
                        <strong>{names.get(r.assignedAgentId)}</strong>
                      ) : (
                        <>
                          Unassigned
                          <small>{r.unassignedReason ? REASONS[r.unassignedReason] : "Waiting for a run"}</small>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside>
          <AddRequest
            onCreated={(r) => {
              setNotice(`Added ${r.id}: ${r.title}`);
              refresh();
            }}
          />
          {agents.length > 0 && (
            <section className="panel">
              <h2>Agent capacity</h2>
              <ul>
                {agents.map((a) => (
                  <li key={a.id}>
                    <span>{a.name} <small>{a.skills.join(", ")}</small></span>
                    <span>{a.remainingPoints} of {a.capacityPoints} left</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
