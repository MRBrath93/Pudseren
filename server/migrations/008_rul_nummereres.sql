-- Chefen kalder rullene 1., 2., 3. og 4. rul. På papkortet skriver han rullets startdag (1, 6, 15 eller 24),
-- og indtil nu brugte appen startdagen som rullets nummer. Nu er nummeret 1–4, og startdagene står
-- i koden (START_DAYS i src/lib/rolls.js), så "rul 24." hedder "4. rul" overalt.

-- Nye numre: 1 → 1., 6 → 2., 15 → 3. og 24 → 4. rul.
UPDATE customers   SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END WHERE roll IS NOT NULL;
UPDATE work_sheets SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END;
UPDATE roll_runs   SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END;
