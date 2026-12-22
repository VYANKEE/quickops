import { expect, test } from "vitest";
import { checkRequest } from "@/queue/intake";

const good = { title: "Fix login", priority: 1, skill: "api", effortPoints: 2 };

test("accepts a good request and trims the title", () => {
  expect(checkRequest({ ...good, title: "  Fix login  " })).toEqual({ ok: true, value: good });
});

test("accepts titles at both length limits", () => {
  expect(checkRequest({ ...good, title: "abc" }).ok).toBe(true);
  expect(checkRequest({ ...good, title: "a".repeat(120) }).ok).toBe(true);
});

test.each([
  ["title", "ab"],
  ["title", "     "],
  ["title", "a".repeat(121)],
  ["title", 12345],
  ["priority", 0],
  ["priority", 4],
  ["priority", "1"],
  ["skill", "devops"],
  ["skill", undefined],
  ["effortPoints", 0],
  ["effortPoints", 6],
  ["effortPoints", 2.5],
  ["effortPoints", null],
])("rejects %s = %j", (field, value) => {
  const result = checkRequest({ ...good, [field]: value });
  expect(result.ok === false && Object.keys(result.fields)).toEqual([field]);
});

test.each([null, undefined, [], "hello", 42])("rejects a body of %j", (body) => {
  expect(checkRequest(body).ok).toBe(false);
});
