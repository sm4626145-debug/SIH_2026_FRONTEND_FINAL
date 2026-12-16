CREATE TABLE `AcademicResearchInterest` (
    `id` VARCHAR(30) NOT NULL,
    `opportunityId` VARCHAR(30) NOT NULL,
    `academicianId` VARCHAR(30) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AcademicResearchInterest_opportunityId_status_createdAt_idx`(`opportunityId`, `status`, `createdAt`),
    INDEX `AcademicResearchInterest_academicianId_createdAt_idx`(`academicianId`, `createdAt`),
    UNIQUE INDEX `AcademicResearchInterest_opportunityId_academicianId_key`(`opportunityId`, `academicianId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcademicResearchInterest`
    ADD CONSTRAINT `AcademicResearchInterest_opportunityId_fkey`
    FOREIGN KEY (`opportunityId`) REFERENCES `Opportunity`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `AcademicResearchInterest`
    ADD CONSTRAINT `AcademicResearchInterest_academicianId_fkey`
    FOREIGN KEY (`academicianId`) REFERENCES `User`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
