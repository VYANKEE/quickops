import { useState, type FormEvent } from "react";
import { fetchJson } from "@/ui/fetchJson";
import { SKILLS, type OpsRequest } from "@/queue/model";
import { checkRequest, type FieldErrors } from "@/queue/intake";

export function AddRequest({ onCreated }: { onCreated: (request: OpsRequest) => void }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const result = checkRequest({
      title: data.get("title"),
      priority: Number(data.get("priority")),
      skill: data.get("skill"),
      effortPoints: Number(data.get("effortPoints")),
    });
    setFailure("");
    setErrors(result.ok ? {} : result.fields);
    if (!result.ok) return;

    setSaving(true);
    try {
      const created = await fetchJson<OpsRequest>("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      form.reset();
      onCreated(created);
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>Add a request</h2>
      <label>
        Title
        <input name="title" placeholder="What needs doing?" aria-invalid={!!errors.title} />
        {errors.title && <span className="field-error">{errors.title}</span>}
      </label>
      <div className="row">
        <label>
          Priority
          <select name="priority" defaultValue="" aria-invalid={!!errors.priority}>
            <option value="" disabled>Choose</option>
            <option value="1">1 (highest)</option>
            <option value="2">2</option>
            <option value="3">3 (lowest)</option>
          </select>
          {errors.priority && <span className="field-error">{errors.priority}</span>}
        </label>
        <label>
          Skill
          <select name="skill" defaultValue="" aria-invalid={!!errors.skill}>
            <option value="" disabled>Choose</option>
            {SKILLS.map((s) => <option key={s}>{s}</option>)}
          </select>
          {errors.skill && <span className="field-error">Choose a skill</span>}
        </label>
        <label>
          Effort (1-5)
          <input name="effortPoints" type="number" min={1} max={5} aria-invalid={!!errors.effortPoints} />
          {errors.effortPoints && <span className="field-error">{errors.effortPoints}</span>}
        </label>
      </div>
      {failure && <p className="notice bad" role="alert">{failure}</p>}
      <button disabled={saving}>{saving ? "Adding..." : "Add request"}</button>
    </form>
  );
}
