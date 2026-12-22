export const SKILLS = ["api", "ui", "data", "security"] as const;

export type Skill = (typeof SKILLS)[number];
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export type Agent = {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
};

export type NewRequest = {
  title: string;
  priority: number;
  skill: Skill;
  effortPoints: number;
};

export type OpsRequest = NewRequest & {
  id: string;
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
};

export type AssignmentSummary = {
  assignedCount: number;
  unassigned: { id: string; reason: UnassignedReason }[];
};
