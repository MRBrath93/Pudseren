-- Rullene hed efter den dag, de startede i november: rul 1., 6., 15. og 24.
-- Men chefen tæller dem som 1., 2., 3. og 4. rul, og datoerne flytter sig fra måned til måned.
-- Nu er rullets nummer bare et nummer. Appen deler selv måneden ligeligt mellem rullene
-- (se rollDays i src/lib/rolls.js), så 1. rul starter den 1., og sidste rul slutter den sidste dag.

-- Nye numre: 1 → 1., 6 → 2., 15 → 3. og 24 → 4. rul.
UPDATE customers   SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END WHERE roll IS NOT NULL;
UPDATE work_sheets SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END;
UPDATE roll_runs   SET roll = CASE roll WHEN 6 THEN 2 WHEN 15 THEN 3 WHEN 24 THEN 4 ELSE roll END;
