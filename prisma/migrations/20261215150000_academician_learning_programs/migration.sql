CREATE TABLE `LearningProgram` (
    `id` VARCHAR(30) NOT NULL,
    `companyId` VARCHAR(30) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `type` ENUM('CERTIFICATION', 'COURSE', 'MENTORSHIP', 'WORKSHOP') NOT NULL,
    `description` TEXT NOT NULL,
    `duration` VARCHAR(100) NOT NULL,
    `seats` INTEGER NOT NULL,
    `enrolledCount` INTEGER NOT NULL DEFAULT 0,
    `skills` TEXT NOT NULL,
    `status` ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `LearningProgram_companyId_status_createdAt_idx`(`companyId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `LearningProgramEnrollment` (
    `id` VARCHAR(30) NOT NULL,
    `programId` VARCHAR(30) NOT NULL,
    `academicianId` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LearningProgramEnrollment_academicianId_createdAt_idx`(`academicianId`, `createdAt`),
    UNIQUE INDEX `LearningProgramEnrollment_programId_academicianId_key`(`programId`, `academicianId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `LearningProgram`
    ADD CONSTRAINT `LearningProgram_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `LearningProgramEnrollment`
    ADD CONSTRAINT `LearningProgramEnrollment_programId_fkey`
    FOREIGN KEY (`programId`) REFERENCES `LearningProgram`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `LearningProgramEnrollment`
    ADD CONSTRAINT `LearningProgramEnrollment_academicianId_fkey`
    FOREIGN KEY (`academicianId`) REFERENCES `User`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
