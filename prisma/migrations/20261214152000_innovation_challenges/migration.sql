-- CreateTable
CREATE TABLE `InnovationChallenge` (
    `id` VARCHAR(30) NOT NULL,
    `companyId` VARCHAR(30) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `domain` VARCHAR(100) NOT NULL,
    `description` TEXT NOT NULL,
    `prize` VARCHAR(191) NULL,
    `deadline` DATETIME(3) NOT NULL,
    `status` ENUM('OPEN', 'CLOSED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `InnovationChallenge_status_deadline_idx`(`status`, `deadline`),
    INDEX `InnovationChallenge_companyId_status_deadline_idx`(`companyId`, `status`, `deadline`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChallengeEntry` (
    `id` VARCHAR(30) NOT NULL,
    `challengeId` VARCHAR(30) NOT NULL,
    `candidateId` VARCHAR(30) NOT NULL,
    `type` ENUM('INDIVIDUAL', 'TEAM') NOT NULL,
    `proposal` TEXT NOT NULL,
    `projectUrl` VARCHAR(2048) NULL,
    `status` ENUM('DRAFT', 'SUBMITTED', 'SHORTLISTED', 'SELECTED', 'REJECTED', 'WITHDRAWN') NOT NULL DEFAULT 'SUBMITTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ChallengeEntry_challengeId_candidateId_key`(`challengeId`, `candidateId`),
    INDEX `ChallengeEntry_challengeId_status_createdAt_idx`(`challengeId`, `status`, `createdAt`),
    INDEX `ChallengeEntry_candidateId_createdAt_idx`(`candidateId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChallengeTeamInvitation` (
    `id` VARCHAR(30) NOT NULL,
    `challengeId` VARCHAR(30) NOT NULL,
    `entryId` VARCHAR(30) NOT NULL,
    `candidateId` VARCHAR(30) NOT NULL,
    `invitedEmail` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'ACCEPTED', 'DECLINED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ChallengeTeamInvitation_challengeId_candidateId_key`(`challengeId`, `candidateId`),
    INDEX `ChallengeTeamInvitation_candidateId_status_createdAt_idx`(`candidateId`, `status`, `createdAt`),
    INDEX `ChallengeTeamInvitation_entryId_status_idx`(`entryId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InnovationChallenge` ADD CONSTRAINT `InnovationChallenge_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChallengeEntry` ADD CONSTRAINT `ChallengeEntry_challengeId_fkey` FOREIGN KEY (`challengeId`) REFERENCES `InnovationChallenge`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChallengeEntry` ADD CONSTRAINT `ChallengeEntry_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChallengeTeamInvitation` ADD CONSTRAINT `ChallengeTeamInvitation_challengeId_fkey` FOREIGN KEY (`challengeId`) REFERENCES `InnovationChallenge`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChallengeTeamInvitation` ADD CONSTRAINT `ChallengeTeamInvitation_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `ChallengeEntry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChallengeTeamInvitation` ADD CONSTRAINT `ChallengeTeamInvitation_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
