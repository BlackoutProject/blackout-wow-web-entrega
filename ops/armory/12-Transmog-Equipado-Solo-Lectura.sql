SELECT JSON_OBJECT(
  'version', 1,
  'exportedAt', DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ'),
  'source', 'new',
  'guid', c.guid,
  'name', c.name,
  'transmogs', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'slot', i.slot,
      'entry', ii.itemEntry,
      'appearance_entry', tm.FakeEntry,
      'template_entry', t.entry,
      'display_id', t.displayid,
      'inventory_type', t.InventoryType,
      'name', t.name,
      'name_es', es.Name,
      'name_pt', pt.Name
    ))
    FROM acore_characters_new.character_inventory i
    JOIN acore_characters_new.item_instance ii
      ON ii.guid = i.item AND ii.owner_guid = i.guid
    JOIN acore_characters_new.custom_transmogrification tm
      ON tm.GUID = ii.guid AND tm.Owner = i.guid
    LEFT JOIN acore_world_new.item_template t ON t.entry = tm.FakeEntry
    LEFT JOIN acore_world_new.item_template_locale es
      ON es.ID = t.entry AND es.locale = 'esES'
    LEFT JOIN acore_world_new.item_template_locale pt
      ON pt.ID = t.entry AND pt.locale = 'ptBR'
    WHERE i.guid = c.guid AND i.bag = 0 AND i.slot BETWEEN 0 AND 18
      AND tm.FakeEntry > 0
  ), JSON_ARRAY())
) AS transmog_personaje_json
FROM acore_characters_new.characters c
WHERE (c.deleteDate IS NULL OR c.deleteDate = 0) AND c.account > 0
ORDER BY c.guid;
