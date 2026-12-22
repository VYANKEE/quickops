import { createRequest, getDb, listRequests } from "@/queue/store";
import { safely } from "@/queue/safely";
import { checkRequest } from "@/queue/intake";

export const GET = safely(() => Response.json(listRequests(getDb())));

export const POST = safely(async (req) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const result = checkRequest(body);
  if (!result.ok) {
    return Response.json({ error: "Please fix the highlighted fields.", fields: result.fields }, { status: 400 });
  }
  return Response.json(createRequest(getDb(), result.value), { status: 201 });
});
