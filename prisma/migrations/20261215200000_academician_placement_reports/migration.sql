CREATE TABLE `AcademicPlacementReport` (
    `id` VARCHAR(30) NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `reportingYear` INTEGER NOT NULL,
    `department` VARCHAR(191) NOT NULL,
    `cohortSize` INTEGER NOT NULL,
    `placedCount` INTEGER NOT NULL,
    `averagePackageLpa` DECIMAL(8, 2) NULL,
    `highestPackageLpa` DECIMAL(8, 2) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AcademicPlacementReport_ownerId_reportingYear_idx`(`ownerId`, `reportingYear`),
    UNIQUE INDEX `AcademicPlacementReport_ownerId_reportingYear_department_key`(`ownerId`, `reportingYear`, `department`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcademicPlacementReport`
    ADD CONSTRAINT `AcademicPlacementReport_ownerId_fkey`
    FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
