CREATE TABLE `InstitutionPlacementReport` (
    `id` VARCHAR(30) NOT NULL,
    `institutionOwnerId` VARCHAR(30) NOT NULL,
    `reportingYear` INTEGER NOT NULL,
    `department` VARCHAR(191) NOT NULL,
    `cohortSize` INTEGER NOT NULL,
    `placedCount` INTEGER NOT NULL,
    `averagePackageLpa` DECIMAL(8,2) NULL,
    `highestPackageLpa` DECIMAL(8,2) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `InstitutionPlacementReport_institutionOwnerId_reportingYear_idx`(`institutionOwnerId`, `reportingYear`),
    UNIQUE INDEX `InstitutionPlacementReport_owner_year_department_key`(`institutionOwnerId`, `reportingYear`, `department`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `InstitutionSkillDemandSnapshot` (
    `id` VARCHAR(30) NOT NULL,
    `institutionOwnerId` VARCHAR(30) NOT NULL,
    `sourceName` VARCHAR(191) NOT NULL,
    `reportingPeriodStart` DATETIME(3) NOT NULL,
    `reportingPeriodEnd` DATETIME(3) NOT NULL,
    `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `InstitutionSkillDemandSnapshot_institutionOwnerId_importedAt_idx`(`institutionOwnerId`, `importedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `InstitutionSkillDemandValue` (
    `id` VARCHAR(30) NOT NULL,
    `snapshotId` VARCHAR(30) NOT NULL,
    `skill` VARCHAR(60) NOT NULL,
    `demandWeight` DECIMAL(18,6) NOT NULL,

    INDEX `InstitutionSkillDemandValue_snapshotId_idx`(`snapshotId`),
    UNIQUE INDEX `InstitutionSkillDemandValue_snapshotId_skill_key`(`snapshotId`, `skill`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `InstitutionPlacementReport`
    ADD CONSTRAINT `InstitutionPlacementReport_institutionOwnerId_fkey`
    FOREIGN KEY (`institutionOwnerId`) REFERENCES `InstitutionProfile`(`userId`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `InstitutionSkillDemandSnapshot`
    ADD CONSTRAINT `InstitutionSkillDemandSnapshot_institutionOwnerId_fkey`
    FOREIGN KEY (`institutionOwnerId`) REFERENCES `InstitutionProfile`(`userId`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `InstitutionSkillDemandValue`
    ADD CONSTRAINT `InstitutionSkillDemandValue_snapshotId_fkey`
    FOREIGN KEY (`snapshotId`) REFERENCES `InstitutionSkillDemandSnapshot`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
