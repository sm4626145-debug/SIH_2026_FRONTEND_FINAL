import type { OpportunityKind, UserRole } from "@prisma/client";

export const candidateOpportunityKinds: OpportunityKind[] = [
  "INTERNSHIP",
  "FULL_TIME",
  "APPRENTICESHIP",
  "PROJECT",
];

export const academicOpportunityKinds: OpportunityKind[] = [
  "INTERNSHIP",
  "FDP",
  "FACULTY_INTERNSHIP",
  "CONSULTANCY",
  "RESEARCH",
];

export function visibleOpportunityKindsForRole(
  role: UserRole,
): OpportunityKind[] | null {
  if (role === "CANDIDATE") {
    return candidateOpportunityKinds;
  }
  if (role === "ACADEMICIAN") {
    return academicOpportunityKinds;
  }
  return null;
}

export function canViewOpportunityKind(
  role: UserRole,
  kind: OpportunityKind,
): boolean {
  const visibleKinds = visibleOpportunityKindsForRole(role);
  return visibleKinds === null || visibleKinds.includes(kind);
}
