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
CREATE INDEX IF NOT EXISTS idx_cards_user ON cards (type, user_id);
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
