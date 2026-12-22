import { getDb, runAssignment } from "@/queue/store";
import { safely } from "@/queue/safely";

export const POST = safely(() => Response.json(runAssignment(getDb())));
