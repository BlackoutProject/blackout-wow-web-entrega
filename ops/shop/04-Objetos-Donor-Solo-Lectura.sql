-- SOLO LECTURA. No activa productos ni modifica objetos, saldos o cuentas.
-- Exporta candidatos del catalogo real. Un nombre Donor NO autoriza su venta.
-- Incluye el token conocido 70099; su precio queda pendiente de confirmar.
SELECT JSON_OBJECT(
  'version',1,
  'exportedAt',DATE_FORMAT(UTC_TIMESTAMP(),'%Y-%m-%dT%H:%i:%sZ'),
  'items',COALESCE(JSON_ARRAYAGG(JSON_OBJECT(
    'entry',t.entry,'template_entry',t.entry,'name',t.name,
    'description',t.description,'quality',t.Quality,
    'display_id',t.displayid,'inventory_type',t.InventoryType,
    'item_class',t.class,'item_subclass',t.subclass,
    'allowable_class',t.AllowableClass,'allowable_race',t.AllowableRace,
    'item_level',t.ItemLevel,'required_level',t.RequiredLevel,
    'armor',t.armor,'delay',t.delay,'dmg_min1',t.dmg_min1,'dmg_max1',t.dmg_max1,
    'container_slots',t.ContainerSlots,'stats_count',t.StatsCount,
    'stat_type1',t.stat_type1,'stat_value1',t.stat_value1,
    'stat_type2',t.stat_type2,'stat_value2',t.stat_value2,
    'stat_type3',t.stat_type3,'stat_value3',t.stat_value3,
    'stat_type4',t.stat_type4,'stat_value4',t.stat_value4,
    'stat_type5',t.stat_type5,'stat_value5',t.stat_value5,
    'stat_type6',t.stat_type6,'stat_value6',t.stat_value6,
    'stat_type7',t.stat_type7,'stat_value7',t.stat_value7,
    'stat_type8',t.stat_type8,'stat_value8',t.stat_value8,
    'stat_type9',t.stat_type9,'stat_value9',t.stat_value9,
    'stat_type10',t.stat_type10,'stat_value10',t.stat_value10,
    'spellid_1',t.spellid_1,'spelltrigger_1',t.spelltrigger_1,
    'spellid_2',t.spellid_2,'spelltrigger_2',t.spelltrigger_2,
    'spellid_3',t.spellid_3,'spelltrigger_3',t.spelltrigger_3,
    'spellid_4',t.spellid_4,'spelltrigger_4',t.spelltrigger_4,
    'spellid_5',t.spellid_5,'spelltrigger_5',t.spelltrigger_5
  )),JSON_ARRAY())
) AS catalogo_donor_real
FROM acore_world_new.item_template t
WHERE LOWER(t.name) LIKE '%donor%' OR t.entry=70099;
