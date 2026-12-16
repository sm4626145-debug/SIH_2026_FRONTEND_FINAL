CREATE TABLE `AcademicCourseEnrollmentCount` (
    `id` VARCHAR(30) NOT NULL,
    `courseId` VARCHAR(30) NOT NULL,
    `term` VARCHAR(80) NOT NULL,
    `enrolledCount` INTEGER NOT NULL,
    `reportDate` DATE NOT NULL,
    `sourceName` VARCHAR(191) NOT NULL,
    `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `AcademicCourseEnrollmentCount_courseId_term_key`(`courseId`, `term`),
    INDEX `AcademicCourseEnrollmentCount_courseId_reportDate_idx`(`courseId`, `reportDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AcademicSkillDemandSnapshot` (
    `id` VARCHAR(30) NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `sourceName` VARCHAR(191) NOT NULL,
    `reportingPeriodStart` DATE NOT NULL,
    `reportingPeriodEnd` DATE NOT NULL,
    `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AcademicSkillDemandSnapshot_ownerId_importedAt_idx`(`ownerId`, `importedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AcademicSkillDemandValue` (
    `id` VARCHAR(30) NOT NULL,
    `snapshotId` VARCHAR(30) NOT NULL,
    `skill` VARCHAR(60) NOT NULL,
    `demandWeight` DECIMAL(18, 6) NOT NULL,

    UNIQUE INDEX `AcademicSkillDemandValue_snapshotId_skill_key`(`snapshotId`, `skill`),
    INDEX `AcademicSkillDemandValue_snapshotId_idx`(`snapshotId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcademicCourseEnrollmentCount` ADD CONSTRAINT `AcademicCourseEnrollmentCount_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `AcademicCourse`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `AcademicSkillDemandSnapshot` ADD CONSTRAINT `AcademicSkillDemandSnapshot_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `AcademicSkillDemandValue` ADD CONSTRAINT `AcademicSkillDemandValue_snapshotId_fkey` FOREIGN KEY (`snapshotId`) REFERENCES `AcademicSkillDemandSnapshot`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
