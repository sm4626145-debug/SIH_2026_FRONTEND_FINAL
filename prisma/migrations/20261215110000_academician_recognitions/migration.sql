CREATE TABLE `AcademicRecognition` (
    `id` VARCHAR(30) NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `type` ENUM('AWARD', 'MEMBERSHIP', 'PATENT') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `organization` VARCHAR(191) NULL,
    `year` INTEGER NOT NULL,
    `referenceNumber` VARCHAR(100) NULL,
    `status` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AcademicRecognition_ownerId_type_year_idx`(`ownerId`, `type`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcademicRecognition` ADD CONSTRAINT `AcademicRecognition_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
