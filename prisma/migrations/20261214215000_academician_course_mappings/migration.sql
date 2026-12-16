CREATE TABLE `AcademicCourse` (
    `id` VARCHAR(30) NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `courseCode` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AcademicCourse_ownerId_updatedAt_idx`(`ownerId`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AcademicCourseSkill` (
    `id` VARCHAR(30) NOT NULL,
    `courseId` VARCHAR(30) NOT NULL,
    `name` VARCHAR(60) NOT NULL,

    UNIQUE INDEX `AcademicCourseSkill_courseId_name_key`(`courseId`, `name`),
    INDEX `AcademicCourseSkill_courseId_idx`(`courseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcademicCourse` ADD CONSTRAINT `AcademicCourse_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `AcademicCourseSkill` ADD CONSTRAINT `AcademicCourseSkill_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `AcademicCourse`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
