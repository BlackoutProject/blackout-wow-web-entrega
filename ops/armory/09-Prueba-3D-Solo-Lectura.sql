-- SOLO LECTURA. Una consulta, sin cambios de tablas, permisos ni configuracion.
-- Exporta la apariencia y el equipo del personaje mas reciente de la base nueva.
-- No exporta cuentas individuales, contrasenas, correos, IP, bolsas ni banco.
-- Los totales incluyen las dos bases de personajes, como solicito el propietario.
-- No presupone donde se guardan las transmogrificaciones o los morphs custom.
WITH elegido AS (
  SELECT c.guid, c.name, c.race, c.class AS class_id, c.gender, c.level,
         c.skin, c.face, c.hairStyle, c.hairColor, c.facialStyle, c.playerFlags
  FROM acore_characters_new.characters c
  WHERE (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0
  ORDER BY c.logout_time DESC, c.guid DESC LIMIT 1
)
SELECT JSON_OBJECT(
  'version', 1,
  'exportedAt', DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ'),
  'totals', (SELECT JSON_OBJECT('accounts',accounts,'characters',characters)
             FROM blackout_armory.totals_public),
  'profiles', COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
    'source','new','guid',c.guid,'name',c.name,'race',c.race,
    'class_id',c.class_id,'gender',c.gender,'level',c.level,'guild_name',g.name,
    'appearance',JSON_OBJECT('race',c.race,'gender',c.gender,'classId',c.class_id,
      'skin',c.skin,'face',c.face,'hairStyle',c.hairStyle,'hairColor',c.hairColor,
      'facialStyle',c.facialStyle,'showHelm',(c.playerFlags & 1024)=0,
      'showCloak',(c.playerFlags & 2048)=0),
    'equipment',COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'slot',i.slot,'entry',ii.itemEntry,'template_entry',t.entry,
      'name',t.name,'description',t.description,'quality',t.Quality,
      'item_level',t.ItemLevel,'required_level',t.RequiredLevel,
      'display_id',t.displayid,'inventory_type',t.InventoryType,
      'enchant_id',CAST(SUBSTRING_INDEX(ii.enchantments,' ',1) AS UNSIGNED),
      'armor',t.armor,'delay',t.delay,'dmg_min1',t.dmg_min1,'dmg_max1',t.dmg_max1,
      'stats_count',t.StatsCount,
      'stat_type1',t.stat_type1,'stat_value1',t.stat_value1,
      'stat_type2',t.stat_type2,'stat_value2',t.stat_value2,
      'stat_type3',t.stat_type3,'stat_value3',t.stat_value3,
      'stat_type4',t.stat_type4,'stat_value4',t.stat_value4,
      'stat_type5',t.stat_type5,'stat_value5',t.stat_value5,
      'stat_type6',t.stat_type6,'stat_value6',t.stat_value6,
      'stat_type7',t.stat_type7,'stat_value7',t.stat_value7,
      'stat_type8',t.stat_type8,'stat_value8',t.stat_value8,
      'stat_type9',t.stat_type9,'stat_value9',t.stat_value9,
      'stat_type10',t.stat_type10,'stat_value10',t.stat_value10
    )) FROM acore_characters_new.character_inventory i
    JOIN acore_characters_new.item_instance ii ON ii.guid=i.item AND ii.owner_guid=i.guid
    LEFT JOIN acore_world_new.item_template t ON t.entry=ii.itemEntry
    WHERE i.guid=c.guid AND i.bag=0 AND i.slot BETWEEN 0 AND 18),JSON_ARRAY())
  )) FROM elegido c
  LEFT JOIN acore_characters_new.guild_member gm ON gm.guid=c.guid
  LEFT JOIN acore_characters_new.guild g ON g.guildid=gm.guildid),JSON_ARRAY())
) AS prueba_armeria_3d;

-- Segundo resultado: nombres de tablas relevantes para localizar apariencias custom.
-- Solo estructura: no lee contenido privado ni aplica ninguna modificacion.
SELECT TABLE_SCHEMA AS base_de_datos,TABLE_NAME AS tabla,COLUMN_NAME AS columna,DATA_TYPE AS tipo
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA IN ('acore_characters','acore_characters_new','acore_world_new')
  AND (TABLE_NAME LIKE '%transmog%' OR TABLE_NAME LIKE '%morph%'
    OR TABLE_NAME LIKE '%appearance%' OR TABLE_NAME LIKE '%customization%')
ORDER BY TABLE_SCHEMA,TABLE_NAME,ORDINAL_POSITION;
