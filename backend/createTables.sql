-- StarBridge (星桥) 数据库初始化脚本
-- 全新部署直接在空库里执行本文件即可；docker compose 会自动导入。

CREATE TABLE IF NOT EXISTS users (
  id BIGINT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  return_reminder_seen_at TIMESTAMPTZ,
  notifications_seen_at TIMESTAMPTZ,
  PRIMARY KEY (type, id)
);

CREATE TABLE IF NOT EXISTS cards (
  id BIGSERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  user_id BIGINT NOT NULL,
  title TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  repo_meta JSONB,
  repo_meta_at TIMESTAMPTZ,
  repo_meta_failed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cards_type_updated_at ON cards (type, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_cards_type_created_at ON cards (type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cards_user ON cards (type, user_id);
CREATE INDEX IF NOT EXISTS idx_cards_type_user_updated_at
  ON cards (type, user_id, updated_at DESC);
-- 同一用户不能重复发布同一仓库（GitHub / Gitee 仓库名大小写不敏感），并发下由唯一索引兜底。
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cards_type_user_title_lower
  ON cards (type, user_id, lower(title));

CREATE TABLE IF NOT EXISTS user_star (
  id BIGSERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  user_id BIGINT NOT NULL,
  card_id BIGINT NOT NULL,
  card_title TEXT NOT NULL,
  author_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (type, user_id, card_id)
);

CREATE INDEX IF NOT EXISTS idx_user_star_user ON user_star (type, user_id);
CREATE INDEX IF NOT EXISTS idx_user_star_card ON user_star (card_id);
-- 广场按作者分组的 Star 计数按 (type, card_id) 走索引聚合，避免全表扫。
CREATE INDEX IF NOT EXISTS idx_user_star_type_card ON user_star (type, card_id);
CREATE INDEX IF NOT EXISTS idx_user_star_author_created ON user_star (type, author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_fork (
  id BIGSERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  user_id BIGINT NOT NULL,
  card_id BIGINT NOT NULL,
  card_title TEXT NOT NULL,
  author_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (type, user_id, card_id)
);

CREATE INDEX IF NOT EXISTS idx_user_fork_user ON user_fork (type, user_id);
CREATE INDEX IF NOT EXISTS idx_user_fork_card ON user_fork (card_id);
CREATE INDEX IF NOT EXISTS idx_user_fork_type_card ON user_fork (type, card_id);
CREATE INDEX IF NOT EXISTS idx_user_fork_author_created ON user_fork (type, author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_bookmark (
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  user_id BIGINT NOT NULL,
  card_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (type, user_id, card_id)
);

CREATE INDEX IF NOT EXISTS idx_user_bookmark_user ON user_bookmark (type, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_notification_read (
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  user_id BIGINT NOT NULL,
  event_key TEXT NOT NULL,
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (type, user_id, event_key)
);

CREATE TABLE IF NOT EXISTS card_report (
  id BIGSERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  card_id BIGINT NOT NULL,
  reporter_id BIGINT NOT NULL,
  card_title TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'fake_repo', 'wrong_owner', 'abuse', 'other')),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by BIGINT
);

-- 同一用户对同一项目同时只能有一条待处理举报，防止重复刷举报。
CREATE UNIQUE INDEX IF NOT EXISTS uniq_card_report_open
  ON card_report (type, reporter_id, card_id)
  WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_card_report_status ON card_report (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_card_report_card ON card_report (type, card_id);


CREATE TABLE IF NOT EXISTS user_follow (
  type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
  follower_id BIGINT NOT NULL,
  followee_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (type, follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);

CREATE INDEX IF NOT EXISTS idx_user_follow_followee
  ON user_follow (type, followee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_follow_follower_created
  ON user_follow (type, follower_id, created_at DESC);
