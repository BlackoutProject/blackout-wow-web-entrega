-- Blackout. Solo guarda las revisiones nuevas, sin alterar saldos ni recibos.
CREATE TABLE IF NOT EXISTS blackout_armory.web_vote_backup_v1 (
  bucket TINYINT UNSIGNED NOT NULL,
  revision BIGINT UNSIGNED NOT NULL,
  saved_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  source_at TIMESTAMP(6) NOT NULL,
  digest BINARY(32) NOT NULL,
  packed LONGBLOB NOT NULL,
  PRIMARY KEY (bucket, revision),
  CHECK (bucket < 4 AND revision > 0 AND OCTET_LENGTH(packed)>4)
) ENGINE=InnoDB;

INSERT INTO blackout_armory.web_vote_backup_v1 (bucket,revision,source_at,digest,packed)
SELECT v.bucket,v.revision,v.updated_at,UNHEX(SHA2(CAST(v.payload AS BINARY),256)),
       COMPRESS(CAST(v.payload AS BINARY))
FROM blackout_armory.web_vote_ledger_v1 v
LEFT JOIN blackout_armory.web_vote_backup_v1 b ON b.bucket=v.bucket AND b.revision=v.revision
WHERE b.bucket IS NULL;

CREATE EVENT IF NOT EXISTS blackout_armory.web_vote_backup_6h_v1
ON SCHEDULE EVERY 6 HOUR STARTS CURRENT_TIMESTAMP + INTERVAL 15 SECOND
ENABLE
DO INSERT INTO blackout_armory.web_vote_backup_v1 (bucket,revision,source_at,digest,packed)
SELECT v.bucket,v.revision,v.updated_at,UNHEX(SHA2(CAST(v.payload AS BINARY),256)),
       COMPRESS(CAST(v.payload AS BINARY))
FROM blackout_armory.web_vote_ledger_v1 v
LEFT JOIN blackout_armory.web_vote_backup_v1 b ON b.bucket=v.bucket AND b.revision=v.revision
WHERE b.bucket IS NULL;

SELECT @@event_scheduler AS agenda, e.status AS estado, e.last_executed AS ejecutado,
  e.interval_value AS intervalo, e.interval_field AS unidad,
  (SELECT COUNT(*) FROM blackout_armory.web_vote_backup_v1 b
     JOIN blackout_armory.web_vote_ledger_v1 v ON b.bucket=v.bucket AND b.revision=v.revision
     WHERE UNCOMPRESS(b.packed)=CAST(v.payload AS BINARY)
       AND UNHEX(SHA2(UNCOMPRESS(b.packed),256))=b.digest) AS copias_verificadas
FROM information_schema.events e
WHERE e.event_schema='blackout_armory' AND e.event_name='web_vote_backup_6h_v1';
