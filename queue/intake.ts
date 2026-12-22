import { SKILLS, type NewRequest } from "./model";

export type FieldErrors = Partial<Record<keyof NewRequest, string>>;

type Result = { ok: true; value: NewRequest } | { ok: false; fields: FieldErrors };

export function checkRequest(input: unknown): Result {
  const body = (input ?? {}) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const priority = body.priority as number;
  const effortPoints = body.effortPoints as number;
  const skill = SKILLS.find((s) => s === body.skill);
  const fields: FieldErrors = {};

  if (title.length < 3 || title.length > 120) {
    fields.title = "Title must be 3 to 120 characters";
  }
  if (![1, 2, 3].includes(priority)) {
    fields.priority = "Priority must be 1, 2 or 3";
  }
  if (!skill) {
    fields.skill = `Skill must be one of ${SKILLS.join(", ")}`;
  }
  if (!Number.isInteger(effortPoints) || effortPoints < 1 || effortPoints > 5) {
    fields.effortPoints = "Effort must be a whole number from 1 to 5";
  }

  if (!skill || Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { title, priority, skill, effortPoints } };
}
