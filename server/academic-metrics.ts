export type SkillDemandWeight = {
  skill: string;
  demandWeight: number;
};

export function normalizeSkillName(skill: string): string {
  return skill.trim().toLowerCase();
}

export function isSkillDemandStale(
  reportingPeriodEnd: Date,
  now: Date = new Date(),
): boolean {
  const cutoff = new Date(
    Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate()),
  )
    .toISOString()
    .slice(0, 10);
  return reportingPeriodEnd.toISOString().slice(0, 10) < cutoff;
}

export function calculateDemandWeightedCoverage(
  courseSkills: string[],
  demandWeights: SkillDemandWeight[],
): number | null {
  if (demandWeights.length === 0) {
    return null;
  }
  const mappedSkills = new Set(courseSkills.map(normalizeSkillName));
  const totalWeight = demandWeights.reduce(
    (total, value) => total + value.demandWeight,
    0,
  );
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return null;
  }
  const coveredWeight = demandWeights.reduce(
    (total, value) =>
      total +
      (mappedSkills.has(normalizeSkillName(value.skill))
        ? value.demandWeight
        : 0),
    0,
  );
  return Math.round((coveredWeight / totalWeight) * 1000) / 10;
}
