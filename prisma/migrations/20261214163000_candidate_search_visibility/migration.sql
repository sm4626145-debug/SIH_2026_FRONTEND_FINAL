-- Add private-by-default candidate search visibility.
ALTER TABLE `CandidateProfile`
    ADD COLUMN `employerSearchable` BOOLEAN NOT NULL DEFAULT false;
