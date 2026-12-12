SELECT TABLE_SCHEMA AS base_de_datos,
       TABLE_NAME AS tabla,
       COLUMN_NAME AS columna,
       COLUMN_TYPE AS tipo
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA IN ('acore_characters_new', 'acore_world_new')
  AND (
    TABLE_NAME REGEXP 'transmog|appearance|outfit|visual|morph|customization'
    OR (
      TABLE_NAME IN ('characters', 'item_instance', 'character_inventory')
      AND COLUMN_NAME REGEXP 'transmog|appearance|display|visual|fake|illusion|morph'
    )
  )
ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION;
