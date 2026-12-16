-- CreateTable
CREATE TABLE `MentorProfile` (
    `id` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `headline` VARCHAR(191) NOT NULL,
    `bio` TEXT NOT NULL,
    `expertise` TEXT NOT NULL,
    `acceptingRequests` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MentorProfile_userId_key`(`userId`),
    INDEX `MentorProfile_acceptingRequests_createdAt_idx`(`acceptingRequests`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MentorshipRequest` (
    `id` VARCHAR(30) NOT NULL,
    `candidateId` VARCHAR(30) NOT NULL,
    `mentorProfileId` VARCHAR(30) NOT NULL,
    `topic` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `scheduledAt` DATETIME(3) NULL,
    `meetingUrl` VARCHAR(2048) NULL,
    `activePairKey` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MentorshipRequest_activePairKey_key`(`activePairKey`),
    INDEX `MentorshipRequest_candidateId_createdAt_idx`(`candidateId`, `createdAt`),
    INDEX `MentorshipRequest_mentorProfileId_status_createdAt_idx`(`mentorProfileId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `MentorProfile` ADD CONSTRAINT `MentorProfile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MentorshipRequest` ADD CONSTRAINT `MentorshipRequest_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MentorshipRequest` ADD CONSTRAINT `MentorshipRequest_mentorProfileId_fkey` FOREIGN KEY (`mentorProfileId`) REFERENCES `MentorProfile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
