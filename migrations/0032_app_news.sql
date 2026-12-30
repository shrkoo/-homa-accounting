CREATE TABLE IF NOT EXISTS app_news (
 id TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 translations TEXT,
 published_at TEXT NOT NULL,
 created_by TEXT,
 is_published INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_app_news_published_date ON app_news(is_published,published_at DESC,created_at DESC);
INSERT OR IGNORE INTO app_news(id,title,body,translations,published_at,created_by,is_published,created_at) VALUES
('news-20261226','پیش‌بینی مالی اضافه شد','حالا می‌توانید موجودی شش‌ماهه یا یک‌ساله خود را روی نمودار ببینید و احتمال موفقیت را بدانید.',NULL,'2026-12-26T12:00:00.000Z','system',1,'2026-12-26T12:00:00.000Z'),
('news-20261220','بودجه‌بندی و یادآوری مالی','برای هر ماه بودجه تعیین کنید و سررسیدها را با اعلان به‌موقع دریافت کنید.',NULL,'2026-12-20T12:00:00.000Z','system',1,'2026-12-20T12:00:00.000Z'),
('news-20261210','هشت زبان، یک برنامه','فارسی، انگلیسی، کردی سورانی، عربی، ترکی، اسپانیایی، فرانسوی و آلمانی.',NULL,'2026-12-10T12:00:00.000Z','system',1,'2026-12-10T12:00:00.000Z');
