-- Profilbillede på brugeren. Browseren gør billedet lille (256 × 256 px), før det sendes,
-- så det kan ligge i databasen ved brugeren og ikke som en fil på serveren.
-- Databasen afviser selv billeder over 60 kB og andre typer end JPEG, PNG og WebP.
-- avatar_updated_at sættes på billedets adresse, så browseren henter det nye billede, når det skiftes.
ALTER TABLE users
  ADD COLUMN avatar bytea CHECK (octet_length(avatar) <= 60000),
  ADD COLUMN avatar_type text CHECK (avatar_type IN ('image/jpeg', 'image/png', 'image/webp')),
  ADD COLUMN avatar_updated_at timestamptz;
