SELECT JSON_OBJECT(
  'version', 1,
  'exportedAt', DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ'),
  'totals', (SELECT JSON_OBJECT('accounts', accounts, 'characters', characters)
             FROM blackout_armory.totals_public),
  'profiles', JSON_ARRAY(JSON_OBJECT(
    'source', c.source, 'guid', c.guid, 'name', c.name,
    'race', c.race, 'class_id', c.class_id, 'gender', a.gender,
    'level', c.level, 'guild_name', c.guild_name,
    'appearance', JSON_OBJECT(
      'race', a.race, 'gender', a.gender, 'classId', a.class_id,
      'skin', a.skin, 'face', a.face, 'hairStyle', a.hairStyle,
      'hairColor', a.hairColor, 'facialStyle', a.facialStyle,
      'showHelm', (a.playerFlags & 1024) = 0,
      'showCloak', (a.playerFlags & 2048) = 0
    ),
    'equipment', COALESCE(e.equipment, JSON_ARRAY()),
    'stats', IF(s.guid IS NULL, NULL, JSON_OBJECT(
      'maxhealth', s.maxhealth, 'strength', s.strength,
      'agility', s.agility, 'stamina', s.stamina,
      'intellect', s.intellect, 'spirit', s.spirit, 'armor', s.armor,
      'attackPower', s.attackPower, 'rangedAttackPower', s.rangedAttackPower,
      'spellPower', s.spellPower, 'resilience', s.resilience,
      'blockPct', s.blockPct, 'dodgePct', s.dodgePct, 'parryPct', s.parryPct,
      'critPct', s.critPct, 'rangedCritPct', s.rangedCritPct,
      'spellCritPct', s.spellCritPct
    ))
  ))
) AS armeria_personaje_json
FROM blackout_armory.characters_public c
JOIN (
  SELECT 'original' AS source, c.guid,
         c.race, c.class AS class_id, c.gender, c.skin, c.face,
         c.hairStyle, c.hairColor, c.facialStyle, c.playerFlags
  FROM acore_characters.characters c
  WHERE (c.deleteDate IS NULL OR c.deleteDate = 0) AND c.account > 0
  UNION ALL
  SELECT 'new' AS source, c.guid,
         c.race, c.class AS class_id, c.gender, c.skin, c.face,
         c.hairStyle, c.hairColor, c.facialStyle, c.playerFlags
  FROM acore_characters_new.characters c
  WHERE (c.deleteDate IS NULL OR c.deleteDate = 0) AND c.account > 0
) AS a ON a.source = c.source AND a.guid = c.guid
LEFT JOIN (
  SELECT i.source, i.guid, JSON_ARRAYAGG(JSON_OBJECT(
    'slot', i.slot, 'entry', i.entry, 'template_entry', t.entry,
    'name', t.name, 'name_es', es.Name, 'name_pt', pt.Name,
    'description', t.description,
    'description_es', es.Description, 'description_pt', pt.Description,
    'quality', t.Quality, 'item_level', t.ItemLevel,
    'required_level', t.RequiredLevel,
    'display_id', t.displayid, 'inventory_type', t.InventoryType,
    'enchant_id', i.enchant_id,
    'armor', t.armor, 'delay', t.delay,
    'dmg_min1', t.dmg_min1, 'dmg_max1', t.dmg_max1,
    'stats_count', t.StatsCount,
    'stat_type1', t.stat_type1, 'stat_value1', t.stat_value1,
    'stat_type2', t.stat_type2, 'stat_value2', t.stat_value2,
    'stat_type3', t.stat_type3, 'stat_value3', t.stat_value3,
    'stat_type4', t.stat_type4, 'stat_value4', t.stat_value4,
    'stat_type5', t.stat_type5, 'stat_value5', t.stat_value5,
    'stat_type6', t.stat_type6, 'stat_value6', t.stat_value6,
    'stat_type7', t.stat_type7, 'stat_value7', t.stat_value7,
    'stat_type8', t.stat_type8, 'stat_value8', t.stat_value8,
    'stat_type9', t.stat_type9, 'stat_value9', t.stat_value9,
    'stat_type10', t.stat_type10, 'stat_value10', t.stat_value10
  )) AS equipment
  FROM (
  SELECT 'original' AS source, i.guid, i.slot, ii.itemEntry AS entry,
         CAST(SUBSTRING_INDEX(ii.enchantments, ' ', 1) AS UNSIGNED) AS enchant_id
  FROM acore_characters.character_inventory i
  JOIN acore_characters.item_instance ii
    ON ii.guid = i.item AND ii.owner_guid = i.guid
  JOIN acore_characters.characters a ON a.guid = i.guid
  WHERE i.bag = 0 AND i.slot BETWEEN 0 AND 18
    AND (a.deleteDate IS NULL OR a.deleteDate = 0) AND a.account > 0
  UNION ALL
  SELECT 'new' AS source, i.guid, i.slot, ii.itemEntry AS entry,
         CAST(SUBSTRING_INDEX(ii.enchantments, ' ', 1) AS UNSIGNED) AS enchant_id
  FROM acore_characters_new.character_inventory i
  JOIN acore_characters_new.item_instance ii
    ON ii.guid = i.item AND ii.owner_guid = i.guid
  JOIN acore_characters_new.characters a ON a.guid = i.guid
  WHERE i.bag = 0 AND i.slot BETWEEN 0 AND 18
    AND (a.deleteDate IS NULL OR a.deleteDate = 0) AND a.account > 0
  ) AS i
  LEFT JOIN acore_world_new.item_template t ON t.entry = i.entry
  LEFT JOIN acore_world_new.item_template_locale es
    ON es.ID = t.entry AND es.locale = 'esES'
  LEFT JOIN acore_world_new.item_template_locale pt
    ON pt.ID = t.entry AND pt.locale = 'ptBR'
  GROUP BY i.source, i.guid
) AS e ON e.source = c.source AND e.guid = c.guid
LEFT JOIN blackout_armory.stats_public s ON s.source = c.source AND s.guid = c.guid
ORDER BY c.source, c.guid;
