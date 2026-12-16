-- CreateTable
CREATE TABLE `CollaborationEvent` (
    `id` VARCHAR(30) NOT NULL,
    `createdById` VARCHAR(30) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `category` VARCHAR(60) NOT NULL,
    `description` TEXT NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NULL,
    `location` VARCHAR(191) NULL,
    `meetingUrl` VARCHAR(2048) NULL,
    `capacity` INTEGER NULL,
    `registeredCount` INTEGER NOT NULL DEFAULT 0,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CollaborationEvent_startsAt_cancelledAt_idx`(`startsAt`, `cancelledAt`),
    INDEX `CollaborationEvent_createdById_startsAt_idx`(`createdById`, `startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CollaborationEventRegistration` (
    `id` VARCHAR(30) NOT NULL,
    `eventId` VARCHAR(30) NOT NULL,
    `candidateId` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CollaborationEventRegistration_candidateId_createdAt_idx`(`candidateId`, `createdAt`),
    UNIQUE INDEX `CollaborationEventRegistration_eventId_candidateId_key`(`eventId`, `candidateId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CollaborationEvent` ADD CONSTRAINT `CollaborationEvent_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CollaborationEventRegistration` ADD CONSTRAINT `CollaborationEventRegistration_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `CollaborationEvent`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CollaborationEventRegistration` ADD CONSTRAINT `CollaborationEventRegistration_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
