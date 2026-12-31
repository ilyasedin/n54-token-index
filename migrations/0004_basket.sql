ALTER TABLE runs ADD COLUMN basket TEXT;
UPDATE runs SET basket = '2027-1';
