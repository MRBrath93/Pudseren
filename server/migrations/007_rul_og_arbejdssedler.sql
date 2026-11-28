-- Datamodellen efter papkortet og mockups v2: kunderne hører til et rul og pudses i bestemte måneder,
-- og chefen samler dem på arbejdssedler, som huskes, til rullet kommer igen.

-- ════════ Kunderne: felterne fra papkortet ════════
-- Det gamle interval i uger passede ikke til papkortet, hvor chefen skriver rul og måneder.
-- Historikken over pudsninger ligger fremover i visits, så "sidst pudset" er ikke længere et felt.
ALTER TABLE customers
  DROP COLUMN interval_weeks,
  DROP COLUMN last_cleaned_on,
  -- Rul: den dag i måneden, rullet starter, fx 24 for "rul 24.". Tom, indtil chefen har udfyldt det.
  ADD COLUMN roll SMALLINT CHECK (roll BETWEEN 1 AND 31),
  -- Månederne, kunden skal pudses i (1 = januar). Tom liste = ikke udfyldt endnu.
  ADD COLUMN months SMALLINT[] NOT NULL DEFAULT '{}'
    CHECK (months <@ ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::SMALLINT[]),
  -- Udvendig og indvendig pris i hele kroner. Tomt felt = udføres ikke, ligesom på papkortet.
  ADD COLUMN price_outside INTEGER CHECK (price_outside >= 0),
  ADD COLUMN price_inside  INTEGER CHECK (price_inside >= 0),
  -- Bystednavn: landsbyen, kunden faktisk bor i, fx Flauenskjold, selvom postbyen er Dronninglund.
  ADD COLUMN district TEXT,
  -- Hvor nøglen ligger. Krypteret og logget ligesom nøglekoden.
  ADD COLUMN key_location_enc TEXT;

-- Rullet og byen er det, chefen sorterer efter.
CREATE INDEX customers_roll_idx ON customers (roll);

-- ════════ Arbejdssedler ════════
-- En arbejdsseddel er en fast gruppe kunder i et rul og en by, fx "Flauenskjold 1" i rul 24.
-- Den huskes, så chefen ikke skal sortere kortene igen, næste gang rullet kommer.
CREATE TABLE work_sheets (
  id                 SERIAL PRIMARY KEY,
  roll               SMALLINT NOT NULL CHECK (roll BETWEEN 1 AND 31),
  district           TEXT NOT NULL,
  number             SMALLINT NOT NULL CHECK (number >= 1),
  -- Medarbejderen fra sidste gang. Foreslås, næste gang rullet kommer.
  default_worker_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (roll, district, number)
);

-- Kunderne på sedlen i den rækkefølge, chefen har valgt. En kunde står højst på én seddel.
CREATE TABLE work_sheet_customers (
  sheet_id     INTEGER NOT NULL REFERENCES work_sheets(id) ON DELETE CASCADE,
  customer_id  INTEGER NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  PRIMARY KEY (sheet_id, customer_id)
);

-- ════════ Et rul i en bestemt måned ════════
-- Fx rul 24. i november 2026. Når chefen godkender det, sendes sedlerne til medarbejderne.
CREATE TABLE roll_runs (
  id           SERIAL PRIMARY KEY,
  roll         SMALLINT NOT NULL CHECK (roll BETWEEN 1 AND 31),
  year         SMALLINT NOT NULL,
  month        SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  approved_at  TIMESTAMPTZ,
  approved_by  INTEGER REFERENCES users(id),
  UNIQUE (roll, year, month)
);

-- Hvem tager sedlen hvilken dag i dette rul, og i hvilken rækkefølge på dagen.
CREATE TABLE sheet_assignments (
  id         SERIAL PRIMARY KEY,
  run_id     INTEGER NOT NULL REFERENCES roll_runs(id) ON DELETE CASCADE,
  sheet_id   INTEGER NOT NULL REFERENCES work_sheets(id) ON DELETE CASCADE,
  worker_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  work_date  DATE,
  day_order  SMALLINT NOT NULL DEFAULT 1,
  UNIQUE (run_id, sheet_id)
);

-- Kunder, der springes over i et bestemt rul, fx fordi kunden har meldt afbud.
CREATE TABLE run_skips (
  run_id       INTEGER NOT NULL REFERENCES roll_runs(id) ON DELETE CASCADE,
  customer_id  INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  PRIMARY KEY (run_id, customer_id)
);

-- ════════ Besøg: det, medarbejderen registrerer ude på ruten ════════
-- pudset: alt er lavet. delvist: ude er pudset, inde mangler (kunden var ikke hjemme).
-- ikke_muligt: intet blev lavet, med en grund.
CREATE TABLE visits (
  id             SERIAL PRIMARY KEY,
  assignment_id  INTEGER NOT NULL REFERENCES sheet_assignments(id) ON DELETE CASCADE,
  customer_id    INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  result         TEXT NOT NULL CHECK (result IN ('pudset', 'delvist', 'ikke_muligt')),
  outside_done   BOOLEAN NOT NULL,
  inside_done    BOOLEAN NOT NULL,
  reason         TEXT CHECK (reason IN ('ikke_hjemme', 'ingen_adgang', 'andet')),
  reason_text    TEXT,
  recorded_by    INTEGER NOT NULL REFERENCES users(id),
  recorded_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, customer_id)
);
