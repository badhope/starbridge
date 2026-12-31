import type { Pool } from 'pg'

/** 幂等的增量结构检查：老库启动时自动补上仓库元数据列、索引与业务表，只做新增不改写已有数据。 */
export async function ensureSchema(pool: Pool): Promise<void> {
  await pool.query(`
      ALTER TABLE cards ADD COLUMN IF NOT EXISTS repo_meta JSONB;
      ALTER TABLE cards ADD COLUMN IF NOT EXISTS repo_meta_at TIMESTAMPTZ;
      ALTER TABLE cards ADD COLUMN IF NOT EXISTS repo_meta_failed BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS return_reminder_seen_at TIMESTAMPTZ;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS notifications_seen_at TIMESTAMPTZ;
      CREATE UNIQUE INDEX IF NOT EXISTS uniq_cards_type_user_title_lower
        ON cards (type, user_id, lower(title));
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
      CREATE INDEX IF NOT EXISTS idx_user_bookmark_user
        ON user_bookmark (type, user_id, created_at DESC);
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
      CREATE UNIQUE INDEX IF NOT EXISTS uniq_card_report_open
        ON card_report (type, reporter_id, card_id)
        WHERE status = 'open';
      CREATE INDEX IF NOT EXISTS idx_card_report_status
        ON card_report (status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_card_report_card
        ON card_report (type, card_id);
      CREATE INDEX IF NOT EXISTS idx_user_star_author_created
        ON user_star (type, author_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_user_fork_author_created
        ON user_fork (type, author_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cards_type_created_at
        ON cards (type, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cards_type_user_updated_at
        ON cards (type, user_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS user_follow (
        type TEXT NOT NULL CHECK (type IN ('GitHub', 'Gitee')),
        follower_id BIGINT NOT NULL,
        followee_id BIGINT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (type, follower_id, followee_id),
        CHECK (follower_id <> followee_id)
      );
      CREATE INDEX IF NOT EXISTS idx_user_star_type_card
        ON user_star (type, card_id);
      CREATE INDEX IF NOT EXISTS idx_user_fork_type_card
        ON user_fork (type, card_id);
      CREATE INDEX IF NOT EXISTS idx_user_follow_followee
        ON user_follow (type, followee_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_user_follow_follower_created
        ON user_follow (type, follower_id, created_at DESC);
    `)
}
