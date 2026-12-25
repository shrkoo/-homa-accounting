-- Per-user push preferences for the four notification types actually sent by the reminder cron.
ALTER TABLE notification_preferences ADD COLUMN goal_enabled INTEGER NOT NULL DEFAULT 0 CHECK(goal_enabled IN (0,1));
ALTER TABLE notification_preferences ADD COLUMN check_enabled INTEGER NOT NULL DEFAULT 0 CHECK(check_enabled IN (0,1));
ALTER TABLE notification_preferences ADD COLUMN promissory_enabled INTEGER NOT NULL DEFAULT 0 CHECK(promissory_enabled IN (0,1));
ALTER TABLE notification_preferences ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 0 CHECK(reminder_enabled IN (0,1));
UPDATE notification_preferences SET goal_enabled=enabled,check_enabled=enabled,promissory_enabled=enabled,reminder_enabled=enabled;
