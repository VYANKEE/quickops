import { getDb, listAgents } from "@/queue/store";
import { safely } from "@/queue/safely";

export const GET = safely(() => Response.json(listAgents(getDb())));
