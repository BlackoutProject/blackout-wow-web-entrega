-- Opcional para sincronizar las altas y transferencias sin esperar a la exportación.
-- Usar solo desde el servidor web con la identidad verificada de la sesión.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.showroom_characters_private AS
SELECT c.guid, SHA2(CONCAT('blackout-room-live-v1:',c.account,':',c.guid),256) AS account_key
FROM acore_characters_new.characters c
WHERE (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0;

GRANT SELECT ON blackout_armory.showroom_characters_private TO 'blackout_armory_web'@'%';
