-- Activación opcional del vínculo en vivo para las Vote Coins de la web.
-- Crear una vez con el administrador de Blackout. No altera saldos ni personajes.
-- La clave coincide con webLedger.address. Solo el backend debe consultar esta vista.
CREATE SQL SECURITY DEFINER VIEW blackout_armory.ranking_first_character AS
SELECT LOWER(SHA2(CONCAT('blackout-web-v1:', c.account), 256)) AS wallet_key,
       MIN(c.guid) AS guid
FROM acore_characters_new.characters c
WHERE c.account > 0 AND COALESCE(c.deleteDate,0) = 0 AND c.name <> ''
GROUP BY c.account;

GRANT SELECT ON blackout_armory.ranking_first_character TO 'blackout_armory_web'@'%';

SELECT COUNT(*) AS cuentas_con_personaje,
       COUNT(DISTINCT wallet_key) AS cuentas_distintas,
       COUNT(DISTINCT guid) AS personajes_distintos
FROM blackout_armory.ranking_first_character;
