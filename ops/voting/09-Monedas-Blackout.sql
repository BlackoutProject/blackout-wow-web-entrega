-- Blackout / MySQL 8. Ejecutar completo una vez en SQLyog.
-- Crea el almacén privado de monedas. No cambia cuentas, personajes ni saldos.
-- La web solo podrá ejecutar estas tres operaciones. No hay permiso de borrado.
CREATE TABLE IF NOT EXISTS blackout_armory.web_vote_ledger_v1 (
  bucket TINYINT UNSIGNED PRIMARY KEY,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
  payload JSON NOT NULL,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CHECK (bucket < 4),
  CHECK (JSON_TYPE(payload) = 'OBJECT' AND JSON_CONTAINS_PATH(payload, 'all', '$.accounts', '$.version')
         AND JSON_TYPE(payload->'$.accounts') = 'OBJECT' AND payload->'$.version' = 1)
) ENGINE=InnoDB;

CREATE PROCEDURE IF NOT EXISTS blackout_armory.web_vote_read_v1(IN slot_id TINYINT UNSIGNED)
SQL SECURITY DEFINER READS SQL DATA
SELECT bucket, revision, CAST(payload AS CHAR CHARACTER SET utf8mb4) AS document_json
FROM blackout_armory.web_vote_ledger_v1 WHERE bucket = slot_id;

-- Solo se puede importar una vez. Los cuatro bloques se crean juntos o ninguno.
CREATE PROCEDURE IF NOT EXISTS blackout_armory.web_vote_import_v1(
  IN b0 LONGTEXT, IN b1 LONGTEXT, IN b2 LONGTEXT, IN b3 LONGTEXT)
SQL SECURITY DEFINER MODIFIES SQL DATA
INSERT INTO blackout_armory.web_vote_ledger_v1 (bucket,payload)
VALUES (0,b0),(1,b1),(2,b2),(3,b3);

-- Si otra solicitud se adelantó, la web vuelve a consultar el saldo y la espera.
CREATE PROCEDURE IF NOT EXISTS blackout_armory.web_vote_save_v1(
  IN slot_id TINYINT UNSIGNED, IN prior_revision BIGINT UNSIGNED, IN next_document LONGTEXT)
SQL SECURITY DEFINER MODIFIES SQL DATA
UPDATE blackout_armory.web_vote_ledger_v1 SET payload=next_document, revision=revision+1
WHERE bucket=slot_id AND revision=prior_revision;

GRANT EXECUTE ON PROCEDURE blackout_armory.web_vote_read_v1 TO 'blackout_armory_web'@'%';
GRANT EXECUTE ON PROCEDURE blackout_armory.web_vote_import_v1 TO 'blackout_armory_web'@'%';
GRANT EXECUTE ON PROCEDURE blackout_armory.web_vote_save_v1 TO 'blackout_armory_web'@'%';

SELECT 'Blackout' AS web, COUNT(*) AS procedimientos_votos
FROM information_schema.routines WHERE routine_schema='blackout_armory'
AND routine_name IN ('web_vote_read_v1','web_vote_import_v1','web_vote_save_v1');
