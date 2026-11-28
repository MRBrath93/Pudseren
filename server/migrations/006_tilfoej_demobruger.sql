-- Demobruger: vejleder og censor kan se chefens visninger uden to-faktor, men kan ikke ændre noget
-- og kan ikke se nøglekoder. Brugeren oprettes med npm run user:create og rollen demo.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('chef', 'medarbejder', 'demo'));
