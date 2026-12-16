import type { Prisma } from "@prisma/client";

export type UserWithProfiles = Prisma.UserGetPayload<{
  include: {
    candidateProfile: true;
    company: true;
    academicianProfile: true;
    institutionProfile: true;
  };
}>;

export function toPublicUser(user: UserWithProfiles) {
  let profile: Record<string, string | string[] | boolean | null> | null = null;

  if (user.candidateProfile) {
    let skills: string[];
    try {
      const parsed: unknown = JSON.parse(user.candidateProfile.skills);
      if (!Array.isArray(parsed) || !parsed.every((skill) => typeof skill === "string")) {
        throw new Error("Stored candidate skills are invalid.");
      }
      skills = parsed;
    } catch (error) {
      throw new Error("Could not read the candidate profile skills.", { cause: error });
    }

    profile = {
      candidateId: user.candidateProfile.candidateId,
      university: user.candidateProfile.university,
      course: user.candidateProfile.course,
      studyYear: user.candidateProfile.studyYear,
      bio: user.candidateProfile.bio,
      location: user.candidateProfile.location,
      skills,
      employerSearchable: user.candidateProfile.employerSearchable,
    };
  } else if (user.company) {
    profile = {
      companyName: user.company.name,
      sector: user.company.sector,
      designation: user.company.contactDesignation,
    };
  } else if (user.academicianProfile) {
    profile = {
      employeeId: user.academicianProfile.employeeId,
      department: user.academicianProfile.department,
      designation: user.academicianProfile.designation,
    };
  } else if (user.institutionProfile) {
    profile = {
      institutionName: user.institutionProfile.institutionName,
      contactPerson: user.institutionProfile.contactPerson,
      institutionType: user.institutionProfile.institutionType,
      affiliatedUniversity: user.institutionProfile.affiliatedUniversity,
    };
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    profile,
    createdAt: user.createdAt,
  };
}
