-- Solo lectura. Exportar el resultado completo en formato JSON de SQLyog.
-- Una fila por personaje, sin identificadores de cuenta ni datos de conexión.
-- El formato hexadecimal conserva los nombres y los acentos al exportar.
-- Los códigos se validan en el servidor. No publicar la exportación bruta.
SELECT COUNT(*) OVER() AS total, c.guid AS hero, COUNT(tm.FakeEntry) AS looks,
  SHA2(CONCAT('blackout-room-v1:',@@server_uuid,':',c.account,':',c.guid,':',HEX(c.name)),256) AS match_code,
  CASE WHEN c.guid = MIN(c.guid) OVER (PARTITION BY c.account) THEN
    SHA2(CONCAT('blackout-voter-v1:',@@server_uuid,':',LOWER(SHA2(CONCAT('blackout-web-v1:',c.account),256)),':',c.guid,':',HEX(c.name)),256)
  END AS first_code,
  CAST(HEX(JSON_ARRAYAGG(JSON_ARRAY(
  UNIX_TIMESTAMP(), c.guid, c.name, c.level, c.race, c.gender, c.class,
  c.skin, c.face, c.hairStyle, c.hairColor, c.facialStyle,
  IF((c.playerFlags & 1024)=0, CAST('true' AS JSON), CAST('false' AS JSON)),
  IF((c.playerFlags & 2048)=0, CAST('true' AS JSON), CAST('false' AS JSON)),
  i.slot, u.itemEntry, t.displayid,
  CAST(SUBSTRING_INDEX(u.enchantments, ' ', 1) AS UNSIGNED),
  tm.FakeEntry, a.displayid, a.InventoryType, a.name, es.Name, pt.Name
))) AS CHAR CHARACTER SET ascii) AS visual_hex
FROM acore_characters_new.characters c
LEFT JOIN acore_characters_new.character_inventory i ON i.guid=c.guid AND i.bag=0 AND i.slot<=18
LEFT JOIN acore_characters_new.item_instance u ON u.guid=i.item AND u.owner_guid=c.guid
LEFT JOIN acore_world_new.item_template t ON t.entry=u.itemEntry
LEFT JOIN acore_characters_new.custom_transmogrification tm ON tm.GUID=u.guid AND tm.Owner=c.guid AND tm.FakeEntry>0
LEFT JOIN acore_world_new.item_template a ON a.entry=tm.FakeEntry
LEFT JOIN acore_world_new.item_template_locale es ON es.ID=a.entry AND es.locale='esES'
LEFT JOIN acore_world_new.item_template_locale pt ON pt.ID=a.entry AND pt.locale='ptBR'
WHERE (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0 AND c.name<>''
GROUP BY c.guid
ORDER BY c.guid;
