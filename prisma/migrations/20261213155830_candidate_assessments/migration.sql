-- CreateTable
CREATE TABLE `AssessmentAttempt` (
    `id` VARCHAR(30) NOT NULL,
    `candidateId` VARCHAR(30) NOT NULL,
    `type` ENUM('SELF_RATING', 'KNOWLEDGE_CHECK') NOT NULL,
    `targetRole` VARCHAR(100) NOT NULL,
    `score` INTEGER NOT NULL,
    `maxScore` INTEGER NOT NULL,
    `answers` LONGTEXT NOT NULL,
    `guidance` LONGTEXT NULL,
    `geminiConsentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AssessmentAttempt_candidateId_createdAt_idx`(`candidateId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AssessmentAttempt` ADD CONSTRAINT `AssessmentAttempt_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
