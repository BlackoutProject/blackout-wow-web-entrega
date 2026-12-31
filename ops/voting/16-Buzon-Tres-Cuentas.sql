-- Blackout-WoW | Buzon de Vote Tokens | MySQL 8.4
-- Ejecutar completo en una sola pestana de SQLyog de Blackout con la cuenta de instalacion.
-- Requiere la instalacion anterior del propietario. No se toca el realm ni se envia correo.
-- Solo se anade una rutina y su permiso de ejecucion. Usa los saldos y recibos existentes.
SET NAMES utf8mb4;
DELIMITER $$
CREATE PROCEDURE IF NOT EXISTS blackout_armory.token_mail_relog_v1(
  IN p_account INT UNSIGNED, IN p_user VARCHAR(32), IN p_request VARCHAR(36),
  IN p_guid INT UNSIGNED, IN p_amount INT UNSIGNED, IN p_before BIGINT UNSIGNED)
SQL SECURITY DEFINER MODIFIES SQL DATA
BEGIN
  DECLARE v_key CHAR(64);
  DECLARE v_anchor, v_lock, v_expected INT UNSIGNED;
  DECLARE v_character VARCHAR(12);
  DECLARE v_ledger JSON;
  DECLARE v_events JSON;
  DECLARE v_sent, v_earned, v_initial, v_prior, v_date BIGINT DEFAULT 0;
  DECLARE v_name VARCHAR(12);
  DECLARE v_mail, v_item, v_mail_high, v_item_high INT UNSIGNED;
  DECLARE v_sender INT UNSIGNED DEFAULT 0;
  DECLARE v_code VARCHAR(24) DEFAULT 'ready';
  DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;

  SET v_key=SHA2(CONCAT('blackout-web-v1:',p_account),256);
  IF p_user IS NULL OR p_account IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_forbidden'; END IF;
  CASE
    WHEN p_account=366 AND SHA2(CONCAT(p_account,':',UPPER(p_user)),256) = 'dd78590fe96b225e0740ea5fa227b7d00693787e9fe37adab17ba021b049f2ab' THEN
      SET v_anchor=NULL, v_expected=230;
    WHEN v_key='f820635977b85671df044d098651b56de7d51bbb2bd2f3fdf9bdcc25cdfdf400' THEN
      SET v_anchor=10, v_character='Druidmasters', v_expected=190;
    WHEN v_key='b9dfd1fa8e94ae68148fe9e24449517a204f92c3340844f9c69cda98d99a5fdb' THEN
      SET v_anchor=163, v_character='Ivy', v_expected=150;
    ELSE SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_forbidden';
  END CASE;
  -- Confirm the login. Guests also need their original character on this realm.
  IF NOT EXISTS(
    SELECT 1 FROM acore_auth.account a
    WHERE a.id=p_account AND BINARY UPPER(a.username)=BINARY UPPER(p_user)
    AND (v_anchor IS NULL OR EXISTS(
      SELECT 1 FROM acore_characters_new.characters c WHERE c.account=a.id AND c.guid=v_anchor
      AND BINARY c.name=BINARY v_character AND c.deleteDate IS NULL)))
  THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_forbidden'; END IF;

  IF p_request IS NOT NULL THEN
    IF NOT IS_UUID(p_request) OR CHAR_LENGTH(p_request)<>36 OR p_before IS NULL OR
      p_amount IS NULL OR p_amount NOT BETWEEN 1 AND 50000 OR p_guid IS NULL OR p_guid=0
    THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_invalid'; END IF;
    START TRANSACTION;
    -- The owner's existing procedure holds bucket 3 while picking mail and
    -- item IDs. Serialize that allocation across all three accounts.
    SELECT bucket INTO v_lock FROM blackout_armory.web_vote_ledger_v1 WHERE bucket=3 FOR UPDATE;
    IF v_lock IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_unavailable'; END IF;
    -- Serialize with the existing revisioned vote writer. Never edit its payload.
    SELECT payload INTO v_ledger FROM blackout_armory.web_vote_ledger_v1
      WHERE bucket=MOD(CONV(LEFT(v_key,2),16,10),4) FOR UPDATE;
    IF v_ledger IS NULL OR COALESCE(JSON_EXTRACT(v_ledger,'$.version'),0)<>1
      OR JSON_EXTRACT(v_ledger,'$.award.issuedAt') IS NULL
    THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_unavailable'; END IF;
    IF EXISTS (SELECT 1 FROM blackout_armory.token_mail_receipts_v1 WHERE request_id=UUID_TO_BIN(p_request)) THEN
      IF NOT EXISTS (SELECT 1 FROM blackout_armory.token_mail_receipts_v1 WHERE request_id=UUID_TO_BIN(p_request)
          AND account_id=p_account AND character_guid=p_guid AND amount=p_amount AND before_sent=p_before)
      THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_conflict'; END IF;
      SET v_code='already_sent';
    ELSE
      SELECT COALESCE(SUM(amount),0) INTO v_sent FROM blackout_armory.token_mail_receipts_v1 WHERE account_id=p_account;
      IF v_sent<>p_before THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_stale'; END IF;
      -- Same credited total as web-ledger. The initial award is a floor, not another vote.
      SET v_events=JSON_EXTRACT(v_ledger,CONCAT('$.accounts."',v_key,'".events'));
      SET v_initial=JSON_EXTRACT(v_ledger,CONCAT('$.award.amounts."',v_key,'"'));
      SET v_date=JSON_EXTRACT(v_ledger,'$.award.issuedAt');
      IF v_initial IS NULL OR v_initial<>v_expected OR v_events IS NULL OR JSON_TYPE(v_events)<>'ARRAY'
        OR v_date IS NULL OR v_date<=0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_unavailable'; END IF;
      SELECT COUNT(*) INTO v_prior FROM JSON_TABLE(v_events,'$[*]' COLUMNS(at_ms BIGINT PATH '$[0]' ERROR ON EMPTY ERROR ON ERROR)) e
        WHERE at_ms<=v_date;
      SET v_earned=JSON_LENGTH(v_events)+GREATEST(0,v_initial-v_prior)+
        IF(JSON_EXTRACT(v_ledger,'$.award.openingGiftAt')>=v_date,100,0);
      IF v_earned<v_sent+p_amount THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_insufficient'; END IF;
      SELECT c.name INTO v_name FROM acore_characters_new.characters c
        JOIN acore_characters_new.characters a ON a.account=c.account AND a.guid=COALESCE(v_anchor,p_guid)
        WHERE c.guid=p_guid AND c.account=p_account AND c.deleteDate IS NULL AND c.name<>''
          AND a.deleteDate IS NULL AND (v_anchor IS NULL OR BINARY a.name=BINARY v_character) FOR UPDATE;
      IF v_name IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_character'; END IF;
      IF NOT EXISTS (SELECT 1 FROM acore_world_new.item_template WHERE entry=61029 AND stackable>=p_amount
          AND maxcount=0 AND bonding=1 AND duration=0 AND (Flags & 134217728)<>0)
      THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_unavailable'; END IF;
      IF (SELECT COUNT(*) FROM acore_characters_new.mail WHERE receiver=p_guid)>=100
      THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_full'; END IF;

      -- Use only unreferenced gaps far below both live generators. PK conflicts abort the whole send.
      SELECT MAX(id) INTO v_mail_high FROM acore_characters_new.mail;
      SELECT MAX(guid) INTO v_item_high FROM acore_characters_new.item_instance;
      WITH RECURSIVE pool(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM pool WHERE n<950)
      SELECT n INTO v_mail FROM pool WHERE n+100<v_mail_high
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.mail WHERE id=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.mail_items WHERE mail_id=n)
        AND NOT EXISTS(SELECT 1 FROM blackout_armory.token_mail_receipts_v1 WHERE mail_id=n)
        LIMIT 1;
      WITH RECURSIVE pool(n) AS (SELECT 100001 UNION ALL SELECT n+1 FROM pool WHERE n<100950)
      SELECT n INTO v_item FROM pool WHERE n+10000<v_item_high
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.item_instance WHERE guid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.mail_items WHERE item_guid=n)
        AND NOT EXISTS(SELECT 1 FROM blackout_armory.token_mail_receipts_v1 WHERE item_guid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.character_inventory WHERE item=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.character_inventory WHERE bag=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.auctionhouse WHERE itemguid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.guild_bank_item WHERE item_guid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.character_gifts WHERE item_guid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.item_refund_instance WHERE item_guid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.item_soulbound_trade_data WHERE itemGuid=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.item_loot_storage WHERE containerGUID=n)
        AND NOT EXISTS(SELECT 1 FROM acore_characters_new.custom_transmogrification WHERE GUID=n)
        LIMIT 1;
      IF v_mail IS NULL OR v_item IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='mail_unavailable'; END IF;
      INSERT INTO blackout_armory.token_mail_receipts_v1
        (request_id,account_id,character_guid,recipient,amount,before_sent,earned,mail_id,item_guid,created_utc)
        VALUES(UUID_TO_BIN(p_request),p_account,p_guid,v_name,p_amount,v_sent,v_earned,v_mail,v_item,UTC_TIMESTAMP(6));
      INSERT INTO acore_characters_new.item_instance(guid,itemEntry,owner_guid,`count`,charges,flags,enchantments)
        VALUES(v_item,61029,p_guid,p_amount,'0 0 0 0 0 ',1,REPEAT('0 ',36));
      -- Sender availability depends on the v2 NPC installation, not this new grant.
      IF EXISTS (SELECT 1 FROM acore_auth.uptime u
          WHERE u.realmid=1 AND u.starttime > (SELECT UNIX_TIMESTAMP(r.CREATED)
            FROM information_schema.ROUTINES r WHERE r.ROUTINE_SCHEMA='blackout_armory'
              AND r.ROUTINE_TYPE='PROCEDURE' AND r.ROUTINE_NAME='owner_token_mail_v2'))
        AND EXISTS (SELECT 1 FROM acore_world_new.creature_template c
          JOIN acore_world_new.creature_template_model m ON m.CreatureID=c.entry
          WHERE c.entry=2006102 AND c.name='Blackout-WoW' AND m.Idx=0)
      THEN SET v_sender=2006102; END IF;
      -- WotLK: HAS_BODY (16) | RETURNED (2). Keep unread. Only applies to this new token mail.
      INSERT INTO acore_characters_new.mail(id,messageType,stationery,sender,receiver,subject,body,has_items,expire_time,deliver_time,money,cod,checked)
        VALUES(v_mail,IF(v_sender=0,0,3),IF(v_sender=0,61,41),v_sender,p_guid,
          'Blackout - Vote Token',
          CONCAT('¡Gracias por votar por Blackout-WoW! Con tu apoyo, más jugadores descubren nuestro reino.',
            CHAR(10),CHAR(10),
            'Thank you for voting for Blackout-WoW! Your support helps more players discover the realm.',
            CHAR(10),CHAR(10),'Blackout Staff'),
          1,UNIX_TIMESTAMP()+2592000,UNIX_TIMESTAMP(),0,0,18);
      INSERT INTO acore_characters_new.mail_items(mail_id,item_guid,receiver) VALUES(v_mail,v_item,p_guid);
      SET v_code='sent';
    END IF;
    COMMIT;
  END IF;

  SELECT v_code AS result, COALESCE(SUM(amount),0) AS sent FROM blackout_armory.token_mail_receipts_v1 WHERE account_id=p_account;
  SELECT guid,name,level,online FROM acore_characters_new.characters
    WHERE account=p_account AND deleteDate IS NULL AND name<>'' ORDER BY level DESC,guid;
  SELECT recipient,amount,DATE_FORMAT(created_utc,'%Y-%m-%dT%H:%i:%sZ') AS sent_at
    FROM blackout_armory.token_mail_receipts_v1 WHERE account_id=p_account ORDER BY before_sent DESC LIMIT 5;
END$$
DELIMITER ;


GRANT EXECUTE ON PROCEDURE blackout_armory.token_mail_relog_v1 TO 'blackout_armory_web'@'%';

-- Read-only installation check. Never generate an order as part of setup.
SELECT IF(COUNT(*)=2 AND EXISTS(
    SELECT 1 FROM acore_auth.account WHERE id=366 AND SHA2(CONCAT(id,':',UPPER(username)),256) = 'dd78590fe96b225e0740ea5fa227b7d00693787e9fe37adab17ba021b049f2ab')
    AND EXISTS(
    SELECT 1 FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='blackout_armory'
    AND ROUTINE_NAME='token_mail_relog_v1' AND ROUTINE_TYPE='PROCEDURE'),
    'Blackout - 3 cuentas verificadas', 'Revisar cuentas de Blackout') AS estado
FROM acore_characters_new.characters c JOIN acore_auth.account a ON a.id=c.account
WHERE c.deleteDate IS NULL AND (
  (c.guid=10 AND BINARY c.name=BINARY 'Druidmasters' AND SHA2(CONCAT('blackout-web-v1:',c.account),256)='f820635977b85671df044d098651b56de7d51bbb2bd2f3fdf9bdcc25cdfdf400') OR
  (c.guid=163 AND BINARY c.name=BINARY 'Ivy' AND SHA2(CONCAT('blackout-web-v1:',c.account),256)='b9dfd1fa8e94ae68148fe9e24449517a204f92c3340844f9c69cda98d99a5fdb'));
