ALTER TABLE "Account" ADD COLUMN "visitFrequencyDays" INTEGER;
ALTER TABLE "Account" ADD CONSTRAINT "Account_visitFrequencyDays_check" CHECK ("visitFrequencyDays" BETWEEN 1 AND 365);
