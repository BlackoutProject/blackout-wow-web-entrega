-- Run only after 13-Buzon-Cualquier-Estado.sql completes without errors.
GRANT EXECUTE ON PROCEDURE blackout_armory.owner_token_mail_v2 TO 'blackout_armory_web'@'%';
