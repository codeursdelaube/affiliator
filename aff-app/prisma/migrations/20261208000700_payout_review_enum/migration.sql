-- Nouvel état : retrait en attente de validation admin (numéro non vérifié).
-- Migration séparée : une valeur d'enum ajoutée ne peut pas servir dans la même transaction.
ALTER TYPE "PayoutStatus" ADD VALUE IF NOT EXISTS 'AWAITING_REVIEW' BEFORE 'PENDING';
