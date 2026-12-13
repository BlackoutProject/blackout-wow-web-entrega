-- MySQL 8. Instalación única. No sobrescribe rutinas existentes.
-- Sin permisos directos sobre las tablas. La web debe verificar la sesión y
-- pasar ambos parámetros exclusivamente desde /api/v1/me/game-account.
-- No incluir estos datos en vistas públicas, rankings, cachés ni registros.
CREATE PROCEDURE blackout_armory.read_my_account_status(
  IN game_id BIGINT UNSIGNED, IN game_name VARCHAR(64) CHARACTER SET utf8mb4
)
READS SQL DATA SQL SECURITY DEFINER
SELECT a.id AS account_id, UNIX_TIMESTAMP() AS checked_at,
       COALESCE((SELECT aa.gmlevel FROM acore_auth.account_access aa
                 WHERE aa.id = a.id AND aa.RealmID IN (-1, 1)
                 ORDER BY aa.RealmID DESC LIMIT 1), 0) AS gm_level,
       COALESCE(v.vip_level, 0) AS vip_level,
       b.bandate AS ban_start, b.unbandate AS ban_end, LEFT(b.banreason, 180) AS ban_reason,
       COALESCE(a.mutetime, 0) AS mute_time,
       CASE WHEN a.mutetime < 0 OR a.mutetime > UNIX_TIMESTAMP()
            THEN LEFT(a.mutereason, 180) END AS mute_reason,
       (SELECT COALESCE(SUM(c.totaltime),0) FROM acore_characters_new.characters c
          WHERE c.account = a.id AND COALESCE(c.deleteDate,0) = 0) AS played_seconds,
       (SELECT COALESCE(MAX(c.level),0) FROM acore_characters_new.characters c
          WHERE c.account = a.id AND COALESCE(c.deleteDate,0) = 0) AS highest_level
FROM acore_auth.account a
JOIN acore_auth.blackout_portal_user p ON p.account_id = a.id
LEFT JOIN acore_world_new.account_vip v ON v.accountId = a.id
LEFT JOIN acore_auth.account_banned b ON b.id = a.id AND b.active = 1
  AND b.bandate <= UNIX_TIMESTAMP()
  AND (b.unbandate = b.bandate OR b.unbandate > UNIX_TIMESTAMP())
WHERE a.id = game_id AND game_id > 0 AND CHAR_LENGTH(TRIM(game_name)) > 0
  AND CAST(UPPER(TRIM(a.username)) AS BINARY) = CAST(UPPER(TRIM(game_name)) AS BINARY)
  AND CAST(UPPER(TRIM(p.username)) AS BINARY) = CAST(UPPER(TRIM(game_name)) AS BINARY)
  AND NOT EXISTS (SELECT 1 FROM acore_auth.blackout_portal_user other
                  WHERE other.account_id = a.id AND other.id <> p.id)
ORDER BY (b.bandate = b.unbandate) DESC, b.unbandate DESC, b.bandate DESC
LIMIT 1;

GRANT EXECUTE ON PROCEDURE blackout_armory.read_my_account_status TO 'blackout_armory_web'@'%';
