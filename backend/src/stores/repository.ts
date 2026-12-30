import { Pool, type PoolClient } from 'pg'
import serviceConfig from '../config'
import { badRequest, conflict, forbidden, notFound } from '../errors'
import type {
  ActivityItem,
  AuthorFollowStats,
  AuthType,
  Card,
  CardHelper,
  CardHelpers,
  CardOwner,
  GroupedCardsPage,
  FollowingAuthorItem,
  FollowingAuthorsPage,
  CardReportFeed,
  CardReportItem,
  CardReportReason,
  CardReportStatus,
  CardTrend,
  NotificationEventType,
  NotificationFeed,
  NotificationFilter,
  NotificationGroup,
  NotificationItem,
  RepoMeta,
  ReceivedActivity,
  ReceivedActivityItem,
  RecentActivityFeed,
  RecentActivityItem,
  ReturnFavoriteItem,
  ReturnFavoritesPage,
  StarQuota,
  User,
  UserActivity,
  UserStar,
  UserSummary,
} from '../types'
import { normalizeRepoMeta } from '../utils/repo_meta'

interface UserRow {
  id: string
  type: AuthType
  name: string
  avatar: string
  created_at: Date
  updated_at: Date
}

interface CardRow {
  id: string
  type: AuthType
  user_id: string
  title: string
  context: string
  star_count?: number | string | null
  fork_count?: number | string | null
  repo_meta?: unknown
  repo_meta_at?: Date | null
  repo_meta_failed?: boolean | null
  owner_name?: string | null
  owner_avatar?: string | null
  created_at: Date
  updated_at: Date
}

interface OwnerRow {
  user_id: string
  owner_name: string | null
  owner_avatar: string | null
}

interface NotificationGroupRow {
  card_id: string
  type: AuthType
  title: string
  context: string | null
  total_count: number | string
  unread_count: number | string
  actor_count: number | string
  latest_at: Date | string
  latest_event_key: string
  latest_event_type: NotificationEventType
}

interface NotificationActorRow {
  card_id: string
  actor_name: string | null
  actor_avatar: string | null
  created_at: Date | string
}

interface UserStarRow {
  id: string
  type: AuthType
  user_id: string
  card_id: string
  card_title: string
  author_id: string
  created_at: Date
}

interface HelperRow {
  name: string | null
  avatar: string | null
  created_at: Date
}

interface ActivityRow {
  card_id: string
  title: string
  context: string
  owner_name: string | null
  owner_avatar: string | null
  star_count: number
  fork_count: number
  created_at: Date
}

interface ReceivedActivityRow {
  card_id: string
  title: string
  context: string
  actor_name: string | null
  actor_avatar: string | null
  created_at: Date
}

interface NotificationRow {
  event_key: string
  event_type: NotificationEventType
  type: AuthType
  card_id: string
  title: string
  context: string | null
  actor_name: string | null
  actor_avatar: string | null
  created_at: Date
  read: boolean
}

interface FollowingAuthorRow {
  name: string
  avatar: string
  card_count: number | string
  follower_count: number | string
  followed_at: Date
}

interface RecentActivityRow {
  event_type: 'star' | 'fork'
  card_id: string
  type: AuthType
  title: string
  context: string | null
  actor_name: string | null
  actor_avatar: string | null
  created_at: Date
}

interface ReturnFavoriteRow {
  claimer_id: string
  claim_count: number
  returned_count: number
  last_claimed_at: Date
  claimer_name: string
  claimer_avatar: string
  returned: boolean
  card_id: string | null
  card_title: string | null
  card_context: string | null
  card_updated_at: Date | null
}

export interface CardsPage {
  count: number
  data: Card[]
}

function toUser(row: UserRow): User {
  return {
    id: BigInt(row.id),
    type: row.type,
    name: row.name,
    avatar: row.avatar,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function repoOwnerFromTitle(title: string): string {
  const matched = /^https:\/\/(?:github\.com|gitee\.com)\/([^/]+)\//.exec(title)
  return matched ? matched[1] : ''
}

function toCardOwner(row: CardRow): CardOwner | undefined {
  if (row.owner_name === undefined && row.owner_avatar === undefined) {
    return undefined
  }
  return {
    name: (row.owner_name || '').trim() || repoOwnerFromTitle(row.title) || '匿名作者',
    avatar: (row.owner_avatar || '').trim(),
  }
}

function toCard(row: CardRow): Card {
  const owner = toCardOwner(row)
  return {
    id: BigInt(row.id),
    type: row.type,
    userId: BigInt(row.user_id),
    title: row.title,
    context: row.context,
    starCount: Number(row.star_count ?? 0),
    forkCount: Number(row.fork_count ?? 0),
    repo: normalizeRepoMeta(row.repo_meta),
    repoMetaAt: row.repo_meta_at ? new Date(row.repo_meta_at) : null,
    repoMetaFailed: Boolean(row.repo_meta_failed),
    ...(owner ? { owner } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toUserStar(row: UserStarRow): UserStar {
  return {
    id: BigInt(row.id),
    type: row.type,
    userId: BigInt(row.user_id),
    cardId: BigInt(row.card_id),
    cardTitle: row.card_title,
    authorId: BigInt(row.author_id),
    createdAt: row.created_at,
  }
}

function toCardHelper(row: HelperRow): CardHelper {
  return {
    name: (row.name || '').trim() || '匿名伙伴',
    avatar: (row.avatar || '').trim(),
    createdAt: row.created_at,
  }
}

function toActivityItem(row: ActivityRow, type: AuthType): ActivityItem {
  return {
    cardId: BigInt(row.card_id),
    type,
    title: row.title,
    context: row.context ?? '',
    owner: {
      name:
        (row.owner_name || '').trim() ||
        repoOwnerFromTitle(row.title) ||
        '匿名作者',
      avatar: (row.owner_avatar || '').trim(),
    },
    starCount: Number(row.star_count ?? 0),
    forkCount: Number(row.fork_count ?? 0),
    createdAt: row.created_at,
  }
}

function toReceivedActivityItem(
  row: ReceivedActivityRow,
  type: AuthType,
): ReceivedActivityItem {
  return {
    cardId: BigInt(row.card_id),
    type,
    title: row.title,
    context: row.context ?? '',
    actor: {
      name: (row.actor_name || '').trim() || '匿名伙伴',
      avatar: (row.actor_avatar || '').trim(),
    },
    createdAt: row.created_at,
  }
}

function toReturnFavorite(
  row: ReturnFavoriteRow,
  type: AuthType,
): ReturnFavoriteItem {
  const card =
    row.card_id && row.card_updated_at
      ? {
          id: BigInt(row.card_id),
          title: row.card_title ?? '',
          context: row.card_context ?? '',
          updatedAt: row.card_updated_at,
        }
      : null
  return {
    claimer: {
      id: BigInt(row.claimer_id),
      type,
      name: row.claimer_name,
      avatar: row.claimer_avatar,
    },
    claimCount: Number(row.claim_count),
    returnedCount: Number(row.returned_count),
    lastClaimedAt: row.last_claimed_at,
    returned: row.returned,
    card,
  }
}

const NOTIFICATION_EVENTS_SELECT = `
  SELECT 'star:' || us.id AS event_key,
         'star' AS event_type,
         us.card_id,
         c.type,
         c.title,
         c.context,
         us.created_at,
         us.user_id AS actor_id,
         COALESCE(actor.name, '匿名伙伴') AS actor_name,
         COALESCE(actor.avatar, '') AS actor_avatar,
         c.user_id AS owner_id
  FROM user_star us
  JOIN cards c ON c.type = us.type AND c.id = us.card_id
  LEFT JOIN users actor ON actor.type = us.type AND actor.id = us.user_id
  WHERE us.type = $1 AND c.user_id = $2 AND us.user_id <> c.user_id
  UNION ALL
  SELECT 'fork:' || uf.id AS event_key,
         'fork' AS event_type,
         uf.card_id,
         c.type,
         c.title,
         c.context,
         uf.created_at,
         uf.user_id AS actor_id,
         COALESCE(actor.name, '匿名伙伴') AS actor_name,
         COALESCE(actor.avatar, '') AS actor_avatar,
         c.user_id AS owner_id
  FROM user_fork uf
  JOIN cards c ON c.type = uf.type AND c.id = uf.card_id
  LEFT JOIN users actor ON actor.type = uf.type AND actor.id = uf.user_id
  WHERE uf.type = $1 AND c.user_id = $2 AND uf.user_id <> c.user_id
  UNION ALL
  SELECT 'project:' || c.id AS event_key,
         'project' AS event_type,
         c.id AS card_id,
         c.type,
         c.title,
         c.context,
         c.created_at,
         c.user_id AS actor_id,
         COALESCE(actor.name, '匿名作者') AS actor_name,
         COALESCE(actor.avatar, '') AS actor_avatar,
         $2::bigint AS owner_id
  FROM user_follow f
  JOIN cards c ON c.type = f.type AND c.user_id = f.followee_id
  LEFT JOIN users actor ON actor.type = c.type AND actor.id = c.user_id
  WHERE f.type = $1
    AND f.follower_id = $2::bigint
    AND c.user_id <> $2::bigint
    AND c.created_at > f.created_at
`

const NOTIFICATION_PAGE_SIZE = 20

function notificationCountsFromRow(
  row: Record<string, number | string | null> | undefined,
): NotificationFeed['counts'] {
  return {
    all: Number(row?.all_count ?? 0),
    star: Number(row?.star_count ?? 0),
    fork: Number(row?.fork_count ?? 0),
    project: Number(row?.project_count ?? 0),
    unread: Number(row?.unread_count ?? 0),
  }
}

function toNotificationItem(row: NotificationRow): NotificationItem {
  return {
    eventKey: row.event_key,
    eventType: row.event_type,
    type: row.type,
    cardId: BigInt(row.card_id),
    title: row.title,
    context: row.context ?? '',
    actor: {
      name: (row.actor_name || '').trim() || '匿名伙伴',
      avatar: (row.actor_avatar || '').trim(),
    },
    createdAt: row.created_at,
    read: Boolean(row.read),
  }
}

const PAGE_SIZE = 10
// 发现页按作者分组的“每页作者数”；一个作者的全部仓库始终放在同一页同一组里。
const GROUP_PAGE_SIZE = 4

export type GroupedSort = 'active' | 'stars' | 'forks' | 'newest'

export interface GroupedCardsOptions {
  query?: string
  sort?: GroupedSort
}

// 分组列表的公共筛选基础：按仓库名、推荐语、作者名、官方简介、语言、话题搜索。
const GROUPED_BASE_SELECT = `
  SELECT c.*,
    COALESCE(u.name, '') AS owner_name,
    COALESCE(u.avatar, '') AS owner_avatar,
    COALESCE(sc.star_count, 0)::int AS star_count,
    COALESCE(fc.fork_count, 0)::int AS fork_count
  FROM cards c
  LEFT JOIN users u ON u.type = c.type AND u.id = c.user_id
  LEFT JOIN (
    SELECT card_id, COUNT(*)::int AS star_count
    FROM user_star
    WHERE type = $1
    GROUP BY card_id
  ) sc ON sc.card_id = c.id
  LEFT JOIN (
    SELECT card_id, COUNT(*)::int AS fork_count
    FROM user_fork
    WHERE type = $1
    GROUP BY card_id
  ) fc ON fc.card_id = c.id
  WHERE c.type = $1
    AND (
      $2 = ''
      OR strpos(lower(c.title), lower($2)) > 0
      OR strpos(lower(COALESCE(c.context, '')), lower($2)) > 0
      OR strpos(lower(COALESCE(u.name, '')), lower($2)) > 0
      OR strpos(lower(COALESCE(c.repo_meta->>'description', '')), lower($2)) > 0
      OR strpos(lower(COALESCE(c.repo_meta->>'language', '')), lower($2)) > 0
      OR strpos(lower(COALESCE(c.repo_meta->>'topics', '')), lower($2)) > 0
    )
`

export class RepositoryPostgres {
  private readonly pool: Pool

  constructor() {
    this.pool = new Pool({
      connectionString: serviceConfig.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    })
    // 连接池里空闲连接的异步错误不应该让整个进程崩溃
    this.pool.on('error', (err) => {
      console.error('[pg] idle client error', err)
    })
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1')
  }

  /**
   * 幂等的增量结构检查：老库启动时自动补上仓库元数据列与 Fork 记录表。
   * 只做新增，不删除/不改写已有数据。
   */
  async ensureSchema(): Promise<void> {
    await this.pool.query(`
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

  async close(): Promise<void> {
    await this.pool.end()
  }

  private async withTransaction<T>(
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (err) {
      try {
        await client.query('ROLLBACK')
      } catch (rollbackErr) {
        console.error('[pg] rollback failed', rollbackErr)
      }
      throw err
    } finally {
      client.release()
    }
  }

  async upsertUser(
    type: AuthType,
    id: bigint,
    name: string,
    avatar: string,
  ): Promise<User> {
    const result = await this.pool.query(
      `INSERT INTO users (id, type, name, avatar, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (type, id)
       DO UPDATE SET name = EXCLUDED.name, avatar = EXCLUDED.avatar, updated_at = NOW()
       RETURNING *`,
      [id.toString(), type, name, avatar],
    )
    return toUser(result.rows[0] as UserRow)
  }

  async getUserById(type: AuthType, userId: bigint): Promise<User | undefined> {
    const result = await this.pool.query(
      'SELECT * FROM users WHERE type = $1 AND id = $2',
      [type, userId.toString()],
    )
    return result.rows[0] ? toUser(result.rows[0] as UserRow) : undefined
  }

  async getCardById(type: AuthType, cardId: bigint): Promise<Card | undefined> {
    const result = await this.pool.query(
      `SELECT cards.*,
         COALESCE(owners.name, '') AS owner_name,
         COALESCE(owners.avatar, '') AS owner_avatar,
         (SELECT COUNT(*)::int FROM user_star us
          WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
         (SELECT COUNT(*)::int FROM user_fork uf
          WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
       FROM cards
       LEFT JOIN users owners
         ON owners.type = cards.type AND owners.id = cards.user_id
       WHERE cards.type = $1 AND cards.id = $2`,
      [type, cardId.toString()],
    )
    return result.rows[0] ? toCard(result.rows[0] as CardRow) : undefined
  }

  /**
   * 按 owner/repo 查找公开卡片，用于可读项目页 /p/:owner/:repo。
   */
  async getCardByRepoFullName(
    type: AuthType,
    fullName: string,
  ): Promise<Card | undefined> {
    const host = type === 'Gitee' ? 'https://gitee.com' : 'https://github.com'
    const title = `${host}/${fullName}`
    const result = await this.pool.query(
      `SELECT cards.*,
         COALESCE(owners.name, '') AS owner_name,
         COALESCE(owners.avatar, '') AS owner_avatar,
         (SELECT COUNT(*)::int FROM user_star us
          WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
         (SELECT COUNT(*)::int FROM user_fork uf
          WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
       FROM cards
       LEFT JOIN users owners
         ON owners.type = cards.type AND owners.id = cards.user_id
       WHERE cards.type = $1 AND LOWER(cards.title) = LOWER($2)
       LIMIT 1`,
      [type, title],
    )
    return result.rows[0] ? toCard(result.rows[0] as CardRow) : undefined
  }

  /**
   * 站点地图索引：只取公开项目的最小字段。
   */
  async getPublicCardIndex(): Promise<
    Pick<Card, 'id' | 'type' | 'title' | 'updatedAt'>[]
  > {
    const result = await this.pool.query(
      `SELECT id, type, title, updated_at
       FROM cards
       ORDER BY updated_at DESC, id DESC
       LIMIT 5000`,
    )
    return (
      result.rows as Pick<CardRow, 'id' | 'type' | 'title' | 'updated_at'>[]
    ).map((row) => ({
      id: BigInt(row.id),
      type: row.type,
      title: row.title,
      updatedAt: new Date(row.updated_at),
    }))
  }

  /**
   * 发布互助仓库：免费发布。
   */
  async createCard(
    userId: bigint,
    type: AuthType,
    title: string,
    context: string,
  ): Promise<Card> {
    const existing = await this.pool.query(
      `SELECT 1 FROM cards
       WHERE type = $1 AND user_id = $2 AND lower(title) = lower($3)`,
      [type, userId.toString(), title],
    )
    if ((existing.rowCount ?? 0) > 0) {
      throw conflict('REPO_ALREADY_PUBLISHED', '你已经发布过这个仓库了')
    }

    try {
      const result = await this.pool.query(
        `INSERT INTO cards
           (type, user_id, title, context, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())
         RETURNING *, 0::int AS star_count, 0::int AS fork_count`,
        [type, userId.toString(), title, context],
      )
      return toCard(result.rows[0] as CardRow)
    } catch (err) {
      // 只有仓库名唯一索引冲突才转成「已发布」；主键等其他唯一约束冲突不能误报。
      if (
        (err as { code?: string; constraint?: string }).code === '23505' &&
        (err as { constraint?: string }).constraint === 'uniq_cards_type_user_title_lower'
      ) {
        throw conflict('REPO_ALREADY_PUBLISHED', '你已经发布过这个仓库了')
      }
      throw err
    }
  }

  /**
   * 修改卡片：仓库地址发布后不可修改，只更新简介，校验归属。
   */
  async updateCard(
    cardId: bigint,
    type: AuthType,
    userId: bigint,
    title: string,
    context: string,
  ): Promise<Card> {
    return this.withTransaction(async (client) => {
      const found = await client.query(
        'SELECT * FROM cards WHERE id = $1 AND type = $2 FOR UPDATE',
        [cardId.toString(), type],
      )
      if (!found.rows[0]) throw notFound('CARD_NOT_FOUND', '卡片不存在')
      const card = found.rows[0] as CardRow
      if (BigInt(card.user_id) !== userId) {
        throw forbidden('NOT_CARD_OWNER', '只能修改自己发布的卡片')
      }
      if (card.title !== title) {
        throw badRequest(
          'REPO_URL_IMMUTABLE',
          '仓库地址发布后不可修改，如需更换请删除后重新发布',
        )
      }

      const updated = await client.query(
        `UPDATE cards
         SET context = $2,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *,
           (SELECT COUNT(*)::int FROM user_star us
            WHERE us.type = $3 AND us.card_id = cards.id) AS star_count,
           (SELECT COUNT(*)::int FROM user_fork uf
            WHERE uf.type = $3 AND uf.card_id = cards.id) AS fork_count`,
        [cardId.toString(), context, type],
      )
      return toCard(updated.rows[0] as CardRow)
    })
  }

  /**
   * 删除卡片：校验归属后删除，不影响已有的互 Star 记录。
   */
  async deleteCard(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<void> {
    await this.withTransaction(async (client) => {
      const found = await client.query(
        'SELECT * FROM cards WHERE id = $1 AND type = $2 FOR UPDATE',
        [cardId.toString(), type],
      )
      if (!found.rows[0]) throw notFound('CARD_NOT_FOUND', '卡片不存在')
      const card = found.rows[0] as CardRow
      if (BigInt(card.user_id) !== userId) {
        throw forbidden('NOT_CARD_OWNER', '只能删除自己发布的卡片')
      }

      await client.query('DELETE FROM cards WHERE id = $1', [cardId.toString()])
    })
  }

  async findUserStar(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<boolean> {
    const result = await this.pool.query(
      'SELECT 1 FROM user_star WHERE type = $1 AND user_id = $2 AND card_id = $3',
      [type, userId.toString(), cardId.toString()],
    )
    return (result.rowCount ?? 0) > 0
  }

  /**
   * 帮点 Star：记录互助关系并返回最新卡片；同一用户对同一卡片只能帮点一次。
   */
  async starCard(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<Card> {
    return this.withTransaction(async (client) => {
      const found = await client.query(
        'SELECT * FROM cards WHERE id = $1 AND type = $2 FOR UPDATE',
        [cardId.toString(), type],
      )
      if (!found.rows[0]) throw notFound('CARD_NOT_FOUND', '卡片不存在')
      const card = found.rows[0] as CardRow

      if (BigInt(card.user_id) === userId) {
        throw badRequest('CANNOT_STAR_OWN_CARD', '不能给自己发布的仓库点 Star')
      }

      const existed = await client.query(
        'SELECT 1 FROM user_star WHERE type = $1 AND user_id = $2 AND card_id = $3',
        [type, userId.toString(), cardId.toString()],
      )
      if ((existed.rowCount ?? 0) > 0) {
        throw conflict('ALREADY_STARRED', '你已经帮这个仓库点过 Star 了')
      }

      await client.query(
        `INSERT INTO user_star (type, user_id, card_id, card_title, author_id, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [
          type,
          userId.toString(),
          cardId.toString(),
          card.title,
          card.user_id,
        ],
      )

      const updated = await client.query(
        `UPDATE cards
         SET updated_at = NOW()
         WHERE id = $1
         RETURNING *,
           (SELECT COUNT(*)::int FROM user_star us
            WHERE us.type = $2 AND us.card_id = cards.id) AS star_count,
           (SELECT COUNT(*)::int FROM user_fork uf
            WHERE uf.type = $2 AND uf.card_id = cards.id) AS fork_count`,
        [cardId.toString(), type],
      )

      return toCard(updated.rows[0] as CardRow)
    })
  }

  async findUserFork(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<boolean> {
    const result = await this.pool.query(
      'SELECT 1 FROM user_fork WHERE type = $1 AND user_id = $2 AND card_id = $3',
      [type, userId.toString(), cardId.toString()],
    )
    return (result.rowCount ?? 0) > 0
  }

  async getUserForkedCardIds(
    type: AuthType,
    userId: bigint,
  ): Promise<string[]> {
    const result = await this.pool.query(
      `SELECT uf.card_id
       FROM user_fork uf
       JOIN cards c ON c.id = uf.card_id AND c.type = uf.type
       WHERE uf.type = $1 AND uf.user_id = $2`,
      [type, userId.toString()],
    )
    return (result.rows as { card_id: string }[]).map((row) =>
      String(row.card_id),
    )
  }

  /**
   * 记录一次站内 Fork：平台上的 Fork 已由控制器调用授权接口完成。
   * 同一用户对同一卡片只记录一次，不重复计数。
   */
  async forkCard(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<Card> {
    await this.withTransaction(async (client) => {
      const found = await client.query(
        'SELECT * FROM cards WHERE id = $1 AND type = $2 FOR UPDATE',
        [cardId.toString(), type],
      )
      if (!found.rows[0]) throw notFound('CARD_NOT_FOUND', '卡片不存在')
      const card = found.rows[0] as CardRow
      if (BigInt(card.user_id) === userId) {
        throw badRequest('CANNOT_FORK_OWN_CARD', '不能 Fork 自己发布的仓库')
      }
      const existed = await client.query(
        'SELECT 1 FROM user_fork WHERE type = $1 AND user_id = $2 AND card_id = $3',
        [type, userId.toString(), cardId.toString()],
      )
      if ((existed.rowCount ?? 0) > 0) {
        throw conflict('ALREADY_FORKED', '你已经 Fork 过这个仓库了')
      }
      await client.query(
        `INSERT INTO user_fork (type, user_id, card_id, card_title, author_id, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [type, userId.toString(), cardId.toString(), card.title, card.user_id],
      )
      await client.query(
        'UPDATE cards SET updated_at = NOW() WHERE id = $1 AND type = $2',
        [cardId.toString(), type],
      )
    })
    const updated = await this.getCardById(type, cardId)
    if (!updated) throw notFound('CARD_NOT_FOUND', '卡片不存在')
    return updated
  }

  /**
   * 保存仓库元数据快照；meta 为 null 表示本次获取失败，只刷新尝试时间并保留旧快照。
   */
  async saveRepoMeta(
    cardId: bigint,
    type: AuthType,
    meta: RepoMeta | null,
  ): Promise<void> {
    if (meta) {
      await this.pool.query(
        `UPDATE cards
         SET repo_meta = $3::jsonb, repo_meta_at = NOW(), repo_meta_failed = FALSE
         WHERE id = $1 AND type = $2`,
        [cardId.toString(), type, JSON.stringify(meta)],
      )
    } else {
      await this.pool.query(
        `UPDATE cards
         SET repo_meta_at = NOW(), repo_meta_failed = TRUE
         WHERE id = $1 AND type = $2`,
        [cardId.toString(), type],
      )
    }
  }

  async getCardsByUserId(
    type: AuthType,
    userId: bigint,
    offset: number,
  ): Promise<CardsPage> {
    const safeOffset = Math.max(0, Math.floor(offset) || 0)
    const [listResult, countResult] = await Promise.all([
      this.pool.query(
        `SELECT cards.*,
           COALESCE(owners.name, '') AS owner_name,
           COALESCE(owners.avatar, '') AS owner_avatar,
           (SELECT COUNT(*)::int FROM user_star us
            WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
           (SELECT COUNT(*)::int FROM user_fork uf
            WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
         FROM cards
         LEFT JOIN users owners
           ON owners.type = cards.type AND owners.id = cards.user_id
         WHERE cards.type = $1 AND cards.user_id = $2
         ORDER BY cards.updated_at DESC, cards.id DESC
         LIMIT $3 OFFSET $4`,
        [type, userId.toString(), PAGE_SIZE, safeOffset],
      ),
      this.pool.query(
        'SELECT COUNT(*)::int AS count FROM cards WHERE type = $1 AND user_id = $2',
        [type, userId.toString()],
      ),
    ])
    return {
      count: countResult.rows[0].count as number,
      data: (listResult.rows as CardRow[]).map(toCard),
    }
  }

  /**
   * 发现页按发布者分组：同一作者的仓库放在同一组，绝不跨页拆散。
   * 作者按最近更新时间排序；组内仓库也按最近更新时间排序。
   */
  async getGroupedCards(
    type: AuthType,
    page: number,
    options: GroupedCardsOptions = {},
  ): Promise<GroupedCardsPage> {
    const safePage = Math.max(1, Math.floor(page) || 1)
    const offset = (safePage - 1) * GROUP_PAGE_SIZE
    const query = String(options.query || '').trim().slice(0, 60)
    const sort: GroupedSort =
      options.sort === 'stars' ||
      options.sort === 'forks' ||
      options.sort === 'newest'
        ? options.sort
        : 'active'
    const baseWithGrouped = `WITH base AS (${GROUPED_BASE_SELECT})`

    const [ownerList, countResult] = await Promise.all([
      this.pool.query(
        `${baseWithGrouped}
         SELECT user_id,
           COALESCE(MAX(owner_name), '') AS owner_name,
           COALESCE(MAX(owner_avatar), '') AS owner_avatar
         FROM base
         GROUP BY user_id
         ORDER BY
           CASE WHEN $3 = 'newest' THEN EXTRACT(EPOCH FROM MAX(created_at)) ELSE 0 END DESC,
           CASE WHEN $3 = 'stars' THEN SUM(star_count) ELSE 0 END DESC,
           CASE WHEN $3 = 'forks' THEN SUM(fork_count) ELSE 0 END DESC,
           MAX(updated_at) DESC,
           user_id DESC
         LIMIT $4 OFFSET $5`,
        [type, query, sort, GROUP_PAGE_SIZE, offset],
      ),
      this.pool.query(
        `${baseWithGrouped}
         SELECT COUNT(*)::int AS count,
           COUNT(DISTINCT user_id)::int AS owner_count
         FROM base`,
        [type, query],
      ),
    ])

    const ownerRows = ownerList.rows as OwnerRow[]
    const cardsByUser = new Map<string, Card[]>()
    if (ownerRows.length) {
      const ownerIds = ownerRows.map((row) => row.user_id)
      const cardsResult = await this.pool.query(
        `${baseWithGrouped}
         SELECT *
         FROM base
         WHERE user_id = ANY($3::bigint[])
         ORDER BY
           CASE WHEN $4 = 'newest' THEN EXTRACT(EPOCH FROM created_at) ELSE 0 END DESC,
           CASE WHEN $4 = 'stars' THEN star_count ELSE 0 END DESC,
           CASE WHEN $4 = 'forks' THEN fork_count ELSE 0 END DESC,
           updated_at DESC,
           id DESC`,
        [type, query, ownerIds, sort],
      )
      for (const row of cardsResult.rows as CardRow[]) {
        const card = toCard(row)
        const list = cardsByUser.get(row.user_id)
        if (list) list.push(card)
        else cardsByUser.set(row.user_id, [card])
      }
    }

    const groups = ownerRows.map((row) => {
      const cards = cardsByUser.get(row.user_id) || []
      const owner: CardOwner = {
        name:
          (row.owner_name || '').trim() ||
          repoOwnerFromTitle(cards[0]?.title || '') ||
          '匿名作者',
        avatar: (row.owner_avatar || '').trim(),
      }
      return {
        userId: BigInt(row.user_id),
        owner,
        cards,
      }
    })

    return {
      count: countResult.rows[0].count as number,
      ownerCount: countResult.rows[0].owner_count as number,
      pageSize: GROUP_PAGE_SIZE,
      groups,
    }
  }

  /**
   * 项目的最近帮点 / Fork 伙伴：只返回公开昵称、头像与操作时间，不暴露 userId。
   */
  async getCardHelpers(
    type: AuthType,
    cardId: bigint,
    limit = 8,
  ): Promise<CardHelpers> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 8), 20)
    const [starResult, forkResult] = await Promise.all([
      this.pool.query(
        `SELECT COALESCE(u.name, '') AS name,
           COALESCE(u.avatar, '') AS avatar,
           us.created_at
         FROM user_star us
         JOIN users u ON u.type = us.type AND u.id = us.user_id
         WHERE us.type = $1 AND us.card_id = $2
         ORDER BY us.created_at DESC, us.id DESC
         LIMIT $3`,
        [type, cardId.toString(), safeLimit],
      ),
      this.pool.query(
        `SELECT COALESCE(u.name, '') AS name,
           COALESCE(u.avatar, '') AS avatar,
           uf.created_at
         FROM user_fork uf
         JOIN users u ON u.type = uf.type AND u.id = uf.user_id
         WHERE uf.type = $1 AND uf.card_id = $2
         ORDER BY uf.created_at DESC, uf.id DESC
         LIMIT $3`,
        [type, cardId.toString(), safeLimit],
      ),
    ])
    return {
      starHelpers: (starResult.rows as HelperRow[]).map(toCardHelper),
      forkHelpers: (forkResult.rows as HelperRow[]).map(toCardHelper),
    }
  }

  /**
   * 同作者除当前卡片外的现存仓库总数（不受展示条数上限影响）。
   */
  async getOwnerCardCount(
    type: AuthType,
    userId: bigint,
    excludeCardId: bigint,
  ): Promise<number> {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS count
       FROM cards
       WHERE type = $1 AND user_id = $2 AND id <> $3`,
      [type, userId.toString(), excludeCardId.toString()],
    )
    return (result.rows[0]?.count as number | undefined) ?? 0
  }

  /**
   * 同作者的其他公开仓库（用于项目详情里的作者项目串联）。
   */
  async getOwnerOtherCards(
    type: AuthType,
    userId: bigint,
    excludeCardId: bigint,
    limit = 12,
  ): Promise<Card[]> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 12), 30)
    const result = await this.pool.query(
      `SELECT cards.*,
         COALESCE(owners.name, '') AS owner_name,
         COALESCE(owners.avatar, '') AS owner_avatar,
         (SELECT COUNT(*)::int FROM user_star us
          WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
         (SELECT COUNT(*)::int FROM user_fork uf
          WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
       FROM cards
       LEFT JOIN users owners
         ON owners.type = cards.type AND owners.id = cards.user_id
       WHERE cards.type = $1
         AND cards.user_id = $2
         AND cards.id <> $3
       ORDER BY cards.updated_at DESC, cards.id DESC
       LIMIT $4`,
      [type, userId.toString(), excludeCardId.toString(), safeLimit],
    )
    return (result.rows as CardRow[]).map(toCard)
  }

  /**
   * 我的仓库总览：只统计当前仍存在的仓库与真实完成的站内 Star / Fork。
   */
  async getUserSummary(type: AuthType, userId: bigint): Promise<UserSummary> {
    const result = await this.pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM cards
          WHERE type = $1 AND user_id = $2) AS card_count,
         (SELECT COUNT(*)::int
          FROM user_star us
          JOIN cards c ON c.type = us.type AND c.id = us.card_id
          WHERE us.type = $1 AND us.author_id = $2 AND c.user_id = $2) AS received_stars,
         (SELECT COUNT(*)::int
          FROM user_fork uf
          JOIN cards c ON c.type = uf.type AND c.id = uf.card_id
          WHERE uf.type = $1 AND uf.author_id = $2 AND c.user_id = $2) AS received_forks,
         (SELECT COUNT(*)::int
          FROM user_star us
          JOIN cards c ON c.type = us.type AND c.id = us.card_id
          WHERE us.type = $1 AND us.user_id = $2 AND c.user_id <> $2) AS given_stars,
         (SELECT COUNT(*)::int
          FROM user_fork uf
          JOIN cards c ON c.type = uf.type AND c.id = uf.card_id
          WHERE uf.type = $1 AND uf.user_id = $2 AND c.user_id <> $2) AS given_forks,
         (SELECT COALESCE(SUM(
            CASE WHEN (c.repo_meta->>'stars') ~ '^[0-9]+$'
              THEN (c.repo_meta->>'stars')::bigint ELSE 0 END
          ), 0)::bigint
          FROM cards c
          WHERE c.type = $1 AND c.user_id = $2) AS platform_stars,
         (SELECT COALESCE(SUM(
            CASE WHEN (c.repo_meta->>'forks') ~ '^[0-9]+$'
              THEN (c.repo_meta->>'forks')::bigint ELSE 0 END
          ), 0)::bigint
          FROM cards c
          WHERE c.type = $1 AND c.user_id = $2) AS platform_forks`,
      [type, userId.toString()],
    )
    const row = result.rows[0] as Record<string, string | number | null>
    return {
      cardCount: Number(row.card_count ?? 0),
      receivedStars: Number(row.received_stars ?? 0),
      receivedForks: Number(row.received_forks ?? 0),
      givenStars: Number(row.given_stars ?? 0),
      givenForks: Number(row.given_forks ?? 0),
      platformStars: Number(row.platform_stars ?? 0),
      platformForks: Number(row.platform_forks ?? 0),
    }
  }

  /**
   * 我帮过的项目：按最近一次实际帮点 / Fork 时间倒序，只返回当前仍存在的仓库。
   */
  async getUserActivity(type: AuthType, userId: bigint): Promise<UserActivity> {
    const buildActivityQuery = (table: 'user_star' | 'user_fork') => `
      SELECT acted.card_id,
        c.title,
        c.context,
        COALESCE(owners.name, '') AS owner_name,
        COALESCE(owners.avatar, '') AS owner_avatar,
        acted.created_at,
        (SELECT COUNT(*)::int FROM user_star s2
         WHERE s2.type = c.type AND s2.card_id = c.id) AS star_count,
        (SELECT COUNT(*)::int FROM user_fork f2
         WHERE f2.type = c.type AND f2.card_id = c.id) AS fork_count
      FROM ${table} acted
      JOIN cards c ON c.type = acted.type AND c.id = acted.card_id
      LEFT JOIN users owners ON owners.type = c.type AND owners.id = c.user_id
      WHERE acted.type = $1 AND acted.user_id = $2
      ORDER BY acted.created_at DESC, acted.id DESC
      LIMIT 50
    `
    const [starResult, forkResult] = await Promise.all([
      this.pool.query(buildActivityQuery('user_star'), [type, userId.toString()]),
      this.pool.query(buildActivityQuery('user_fork'), [type, userId.toString()]),
    ])
    return {
      stars: (starResult.rows as ActivityRow[]).map((row) =>
        toActivityItem(row, type),
      ),
      forks: (forkResult.rows as ActivityRow[]).map((row) =>
        toActivityItem(row, type),
      ),
    }
  }

  /**
   * 我收到的帮助：谁帮点 / Fork 了我的哪些仓库，按最近时间倒序，只返回当前仍存在的仓库。
   */
  async getReceivedActivity(
    type: AuthType,
    userId: bigint,
  ): Promise<ReceivedActivity> {
    const buildReceivedQuery = (table: 'user_star' | 'user_fork') => `
      SELECT acted.card_id,
        c.title,
        c.context,
        COALESCE(actors.name, '') AS actor_name,
        COALESCE(actors.avatar, '') AS actor_avatar,
        acted.created_at
      FROM ${table} acted
      JOIN cards c ON c.type = acted.type AND c.id = acted.card_id
      LEFT JOIN users actors ON actors.type = acted.type AND actors.id = acted.user_id
      WHERE acted.type = $1
        AND acted.author_id = $2
        AND c.user_id = $2
      ORDER BY acted.created_at DESC, acted.id DESC
      LIMIT 50
    `
    const [starResult, forkResult] = await Promise.all([
      this.pool.query(buildReceivedQuery('user_star'), [type, userId.toString()]),
      this.pool.query(buildReceivedQuery('user_fork'), [type, userId.toString()]),
    ])
    return {
      stars: (starResult.rows as ReceivedActivityRow[]).map((row) =>
        toReceivedActivityItem(row, type),
      ),
      forks: (forkResult.rows as ReceivedActivityRow[]).map((row) =>
        toReceivedActivityItem(row, type),
      ),
    }
  }

  async getNotifications(
    type: AuthType,
    userId: bigint,
    options: {
      filter?: NotificationFilter
      page?: number
      group?: 'event' | 'card'
    } = {},
  ): Promise<NotificationFeed> {
    const filter: NotificationFilter =
      options.filter === 'star' ||
      options.filter === 'fork' ||
      options.filter === 'project' ||
      options.filter === 'unread'
        ? options.filter
        : 'all'
    const groupedMode = options.group === 'card'
    const safePage = Math.max(1, Math.floor(options.page || 1) || 1)
    const offset = (safePage - 1) * NOTIFICATION_PAGE_SIZE
    const params = [type, userId.toString()]
    const base = `
      WITH events AS (${NOTIFICATION_EVENTS_SELECT}),
      marked AS (
        SELECT e.*,
          (e.created_at <= COALESCE(u.notifications_seen_at, to_timestamp(0))
           OR EXISTS (
             SELECT 1 FROM user_notification_read r
             WHERE r.type = $1 AND r.user_id = $2 AND r.event_key = e.event_key
           )) AS read
        FROM events e
        LEFT JOIN users u ON u.type = $1 AND u.id = $2
      )
    `
    const filterSql = `(
      $3::text = 'all'
      OR ($3::text = 'unread' AND NOT read)
      OR event_type = $3::text
    )`
    const countsPromise = this.pool.query(
      `${base}
       SELECT COUNT(*)::int AS all_count,
         COUNT(*) FILTER (WHERE event_type = 'star')::int AS star_count,
         COUNT(*) FILTER (WHERE event_type = 'fork')::int AS fork_count,
         COUNT(*) FILTER (WHERE event_type = 'project')::int AS project_count,
         COUNT(*) FILTER (WHERE NOT read)::int AS unread_count
       FROM marked`,
      params,
    )
    if (groupedMode) {
      const [countsResult, groupCountResult, groupResult] = await Promise.all([
        countsPromise,
        this.pool.query(
          `${base}
           SELECT COUNT(DISTINCT card_id)::int AS count
           FROM marked
           WHERE ${filterSql}`,
          [...params, filter],
        ),
        this.pool.query(
          `${base}
           SELECT card_id,
             MAX(type) AS type,
             MAX(title) AS title,
             MAX(context) AS context,
             COUNT(*)::int AS total_count,
             COUNT(*) FILTER (WHERE NOT read)::int AS unread_count,
             COUNT(DISTINCT actor_id)::int AS actor_count,
             MAX(created_at) AS latest_at,
             (ARRAY_AGG(event_key ORDER BY created_at DESC, event_key DESC))[1] AS latest_event_key,
             (ARRAY_AGG(event_type ORDER BY created_at DESC, event_key DESC))[1] AS latest_event_type
           FROM marked
           WHERE ${filterSql}
           GROUP BY card_id
           ORDER BY latest_at DESC, card_id DESC
           LIMIT $4 OFFSET $5`,
          [...params, filter, NOTIFICATION_PAGE_SIZE, offset],
        ),
      ])
      const counts = notificationCountsFromRow(countsResult.rows[0])
      const groupRows = groupResult.rows as NotificationGroupRow[]
      const actorsByCard = new Map<string, CardOwner[]>()
      if (groupRows.length) {
        const cardIds = groupRows.map((row) => String(row.card_id))
        const actorResult = await this.pool.query(
          `${base}
           SELECT card_id, actor_name, actor_avatar, created_at
           FROM marked
           WHERE ${filterSql}
             AND card_id = ANY($4::bigint[])
           ORDER BY created_at DESC, event_key DESC`,
          [...params, filter, cardIds],
        )
        for (const actorRow of actorResult.rows as NotificationActorRow[]) {
          const key = String(actorRow.card_id)
          const list = actorsByCard.get(key) || []
          if (list.length >= 5) continue
          const name = (actorRow.actor_name || '').trim() || '匿名伙伴'
          if (list.some((actor) => actor.name === name)) continue
          list.push({ name, avatar: (actorRow.actor_avatar || '').trim() })
          actorsByCard.set(key, list)
        }
      }
      const groups: NotificationGroup[] = groupRows.map((row) => {
        const unreadCount = Number(row.unread_count ?? 0)
        return {
          cardId: BigInt(row.card_id),
          type: row.type,
          title: row.title,
          context: row.context ?? '',
          totalCount: Number(row.total_count ?? 0),
          unreadCount,
          actorCount: Number(row.actor_count ?? 0),
          latestAt: new Date(row.latest_at),
          latestEventKey: row.latest_event_key,
          latestEventType: row.latest_event_type,
          actors: actorsByCard.get(String(row.card_id)) || [],
          read: unreadCount === 0,
        }
      })
      const groupCount = Number(groupCountResult.rows[0]?.count ?? 0)
      return {
        count: groupCount,
        unreadCount: counts.unread,
        counts,
        page: safePage,
        pageSize: NOTIFICATION_PAGE_SIZE,
        pageCount: Math.ceil(groupCount / NOTIFICATION_PAGE_SIZE),
        data: [],
        grouped: true,
        groups,
      }
    }

    const [countsResult, listResult] = await Promise.all([
      countsPromise,
      this.pool.query(
        `${base}
         SELECT event_key, event_type, type, card_id, title, context,
           actor_name, actor_avatar, created_at, read
         FROM marked
         WHERE ${filterSql}
         ORDER BY created_at DESC, event_key DESC
         LIMIT $4 OFFSET $5`,
        [...params, filter, NOTIFICATION_PAGE_SIZE, offset],
      ),
    ])
    const counts = notificationCountsFromRow(countsResult.rows[0])
    const count =
      filter === 'star'
        ? counts.star
        : filter === 'fork'
          ? counts.fork
          : filter === 'project'
            ? counts.project
            : filter === 'unread'
              ? counts.unread
              : counts.all
    return {
      count,
      unreadCount: counts.unread,
      counts,
      page: safePage,
      pageSize: NOTIFICATION_PAGE_SIZE,
      pageCount: Math.ceil(count / NOTIFICATION_PAGE_SIZE),
      data: (listResult.rows as NotificationRow[]).map(toNotificationItem),
    }
  }

  async markNotificationRead(
    type: AuthType,
    userId: bigint,
    eventKey: string,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `WITH events AS (${NOTIFICATION_EVENTS_SELECT})
       SELECT 1 FROM events
       WHERE event_key = $3 AND owner_id = $2
       LIMIT 1`,
      [type, userId.toString(), eventKey],
    )
    if (!result.rowCount) return false
    await this.pool.query(
      `INSERT INTO user_notification_read (type, user_id, event_key)
       VALUES ($1, $2, $3)
       ON CONFLICT (type, user_id, event_key) DO NOTHING`,
      [type, userId.toString(), eventKey],
    )
    return true
  }

  async markCardNotificationsRead(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `WITH events AS (${NOTIFICATION_EVENTS_SELECT}),
       target AS (
         SELECT event_key FROM events
         WHERE owner_id = $2 AND card_id = $3
       ),
       inserted AS (
         INSERT INTO user_notification_read (type, user_id, event_key)
         SELECT $1, $2, event_key FROM target
         ON CONFLICT (type, user_id, event_key) DO NOTHING
         RETURNING 1
       )
       SELECT (SELECT COUNT(*)::int FROM target) AS total,
              (SELECT COUNT(*)::int FROM inserted) AS inserted`,
      [type, userId.toString(), cardId.toString()],
    )
    return Number(result.rows[0]?.total ?? 0) > 0
  }

  async markAllNotificationsRead(type: AuthType, userId: bigint): Promise<Date> {
    const result = await this.pool.query(
      `UPDATE users
       SET notifications_seen_at = NOW()
       WHERE type = $1 AND id = $2
       RETURNING notifications_seen_at`,
      [type, userId.toString()],
    )
    const seenAt = result.rows[0]?.notifications_seen_at as Date | string | undefined
    return seenAt ? new Date(seenAt) : new Date()
  }

  /**
   * 按公开昵称（大小写不敏感）找到当前有现存公开项目的作者；只在内部使用，不直接对外返回 id。
   */
  async resolvePublicAuthor(
    type: AuthType,
    name: string,
  ): Promise<{ id: string; name: string; avatar: string } | undefined> {
    const authorResult = await this.pool.query(
      `SELECT u.id, u.name, u.avatar
       FROM users u
       WHERE u.type = $1
         AND lower(u.name) = lower($2)
         AND EXISTS (
           SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
         )
       ORDER BY CASE WHEN u.name = $2 THEN 0 ELSE 1 END, u.id ASC
       LIMIT 1`,
      [type, name],
    )
    return authorResult.rows[0] as
      | { id: string; name: string; avatar: string }
      | undefined
  }

  /**
   * 公开作者主页：按公开昵称大小写不敏感找到有现存卡片的作者，返回作者公开资料、
   * 最近 100 个公开项目与全量聚合统计（不返回 userId）。
   */
  async getPublicAuthorProfile(
    type: AuthType,
    name: string,
  ): Promise<{
    owner: CardOwner
    cards: Card[]
    totalCards: number
    starTotal: number
    forkTotal: number
    platformStarTotal: number
    platformForkTotal: number
    followerCount: number
    followingCount: number
  } | undefined> {
    const author = await this.resolvePublicAuthor(type, name)
    if (!author) return undefined
    const [cardsResult, statsResult] = await Promise.all([
      this.pool.query(
        `SELECT cards.*,
           COALESCE(owners.name, '') AS owner_name,
           COALESCE(owners.avatar, '') AS owner_avatar,
           (SELECT COUNT(*)::int FROM user_star us
            WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
           (SELECT COUNT(*)::int FROM user_fork uf
            WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
         FROM cards
         LEFT JOIN users owners
           ON owners.type = cards.type AND owners.id = cards.user_id
         WHERE cards.type = $1 AND cards.user_id = $2
         ORDER BY cards.updated_at DESC, cards.id DESC
         LIMIT 100`,
        [type, author.id],
      ),
      this.pool.query(
        `SELECT
           (SELECT COUNT(*)::int FROM cards
            WHERE type = $1 AND user_id = $2) AS total_cards,
           (SELECT COUNT(*)::int FROM user_star us
            JOIN cards c ON c.type = us.type AND c.id = us.card_id
            WHERE us.type = $1 AND c.user_id = $2) AS star_total,
           (SELECT COUNT(*)::int FROM user_fork uf
            JOIN cards c ON c.type = uf.type AND c.id = uf.card_id
            WHERE uf.type = $1 AND c.user_id = $2) AS fork_total,
           (SELECT COALESCE(SUM(
              CASE WHEN (c.repo_meta->>'stars') ~ '^[0-9]+$'
                THEN (c.repo_meta->>'stars')::bigint ELSE 0 END
            ), 0)::bigint
            FROM cards c
            WHERE c.type = $1 AND c.user_id = $2) AS platform_star_total,
           (SELECT COALESCE(SUM(
              CASE WHEN (c.repo_meta->>'forks') ~ '^[0-9]+$'
                THEN (c.repo_meta->>'forks')::bigint ELSE 0 END
            ), 0)::bigint
            FROM cards c
            WHERE c.type = $1 AND c.user_id = $2) AS platform_fork_total,
           (SELECT COUNT(*)::int FROM user_follow f
            JOIN users u ON u.type = f.type AND u.id = f.follower_id
            WHERE f.type = $1 AND f.followee_id = $2::bigint) AS follower_count,
           (SELECT COUNT(*)::int FROM user_follow f
            JOIN users u ON u.type = f.type AND u.id = f.followee_id
            WHERE f.type = $1 AND f.follower_id = $2::bigint
              AND EXISTS (
                SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
              )) AS following_count`,
        [type, author.id],
      ),
    ])
    const stats = statsResult.rows[0] as Record<string, number | string | null>
    const cards = (cardsResult.rows as CardRow[]).map(toCard)
    return {
      owner: {
        name: (author.name || '').trim() || cards[0]?.owner?.name || name,
        avatar: (author.avatar || '').trim(),
      },
      cards,
      totalCards: Number(stats?.total_cards ?? cards.length),
      starTotal: Number(stats?.star_total ?? 0),
      forkTotal: Number(stats?.fork_total ?? 0),
      platformStarTotal: Number(stats?.platform_star_total ?? 0),
      platformForkTotal: Number(stats?.platform_fork_total ?? 0),
      followerCount: Number(stats?.follower_count ?? 0),
      followingCount: Number(stats?.following_count ?? 0),
    }
  }

  /** 公开 Atom 订阅源：最新公开项目（不返回 userId）。 */
  async getPublicFeedCards(limit = 30): Promise<Card[]> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 30), 100)
    const result = await this.pool.query(
      `SELECT cards.*,
         COALESCE(owners.name, '') AS owner_name,
         COALESCE(owners.avatar, '') AS owner_avatar,
         (SELECT COUNT(*)::int FROM user_star us
          WHERE us.type = cards.type AND us.card_id = cards.id) AS star_count,
         (SELECT COUNT(*)::int FROM user_fork uf
          WHERE uf.type = cards.type AND uf.card_id = cards.id) AS fork_count
       FROM cards
       LEFT JOIN users owners
         ON owners.type = cards.type AND owners.id = cards.user_id
       ORDER BY cards.created_at DESC, cards.id DESC
       LIMIT $1`,
      [safeLimit],
    )
    return (result.rows as CardRow[]).map(toCard)
  }

  /** 站点地图用：有现存公开项目的作者（公开昵称与平台类型）。 */
  async getPublicAuthorIndex(): Promise<{ type: AuthType; name: string }[]> {
    const result = await this.pool.query(
      `SELECT DISTINCT u.type, u.name
       FROM users u
       WHERE u.name <> ''
         AND EXISTS (
           SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
         )
       ORDER BY u.type ASC, u.name ASC`,
    )
    return (result.rows as { type: AuthType; name: string }[]).map((row) => ({
      type: row.type,
      name: String(row.name || '').trim(),
    }))
  }

  /**
   * 近 N 天（默认 14）站内真实 Star/Fork 新增趋势，按北京时间自然日聚合。
   * 只统计现存卡片收到的真实事件；没有新增的日期补 0，避免曲线从半空开始。
   */
  async getCardTrend(
    type: AuthType,
    cardId: bigint,
    days = 14,
  ): Promise<CardTrend> {
    const safeDays = Math.min(30, Math.max(1, Math.floor(days) || 14))
    const result = await this.pool.query(
      `WITH bounds AS (
         SELECT ((NOW() AT TIME ZONE 'Asia/Shanghai')::date - ($3::int - 1)) AS start_day,
                (NOW() AT TIME ZONE 'Asia/Shanghai')::date AS end_day
       ),
       days AS (
         SELECT generate_series(start_day, end_day, INTERVAL '1 day')::date AS day
         FROM bounds
       ),
       stars AS (
         SELECT ((created_at AT TIME ZONE 'Asia/Shanghai')::date) AS day, COUNT(*)::int AS count
         FROM user_star, bounds
         WHERE type = $1 AND card_id = $2
           AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN start_day AND end_day
         GROUP BY 1
       ),
       forks AS (
         SELECT ((created_at AT TIME ZONE 'Asia/Shanghai')::date) AS day, COUNT(*)::int AS count
         FROM user_fork, bounds
         WHERE type = $1 AND card_id = $2
           AND (created_at AT TIME ZONE 'Asia/Shanghai')::date BETWEEN start_day AND end_day
         GROUP BY 1
       )
       SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
              COALESCE(stars.count, 0)::int AS stars,
              COALESCE(forks.count, 0)::int AS forks
       FROM days
       LEFT JOIN stars ON stars.day = days.day
       LEFT JOIN forks ON forks.day = days.day
       ORDER BY days.day ASC`,
      [type, cardId.toString(), safeDays],
    )
    const points = result.rows.map((row) => ({
      date: String((row as { day: string }).day),
      stars: Number((row as { stars: number | string }).stars) || 0,
      forks: Number((row as { forks: number | string }).forks) || 0,
    }))
    return {
      days: safeDays,
      stars: points.reduce((sum, point) => sum + point.stars, 0),
      forks: points.reduce((sum, point) => sum + point.forks, 0),
      points,
    }
  }

  async createCardReport(
    type: AuthType,
    reporterId: bigint,
    cardId: bigint,
    cardTitle: string,
    reason: CardReportReason,
    details: string,
  ): Promise<bigint> {
    try {
      const result = await this.pool.query(
        `INSERT INTO card_report (type, card_id, reporter_id, card_title, reason, details)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [type, cardId.toString(), reporterId.toString(), cardTitle, reason, details],
      )
      return BigInt((result.rows[0] as { id: string | number }).id)
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw conflict('ALREADY_REPORTED', '你已经举报过这个项目了，管理员会一并核实处理。')
      }
      throw err
    }
  }

  async getCardReports(
    type: AuthType,
    status: CardReportStatus | 'all',
    page = 1,
  ): Promise<CardReportFeed> {
    const safePage = Math.max(1, Math.floor(page) || 1)
    const pageSize = 20
    const offset = (safePage - 1) * pageSize
    const [countsResult, listResult] = await Promise.all([
      this.pool.query(
        `SELECT COUNT(*)::int AS all_count,
           COUNT(*) FILTER (WHERE status = 'open')::int AS open_count,
           COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_count,
           COUNT(*) FILTER (WHERE status = 'dismissed')::int AS dismissed_count
         FROM card_report
         WHERE type = $1`,
        [type],
      ),
      this.pool.query(
        `SELECT r.id, r.type, r.card_id, r.card_title, r.reason, r.details,
           r.status, r.resolution_note, r.created_at, r.resolved_at,
           COALESCE(c.context, '') AS card_context,
           COALESCE(owner.name, '') AS owner_name,
           COALESCE(owner.avatar, '') AS owner_avatar,
           COALESCE(reporter.name, '匿名用户') AS reporter_name,
           COALESCE(reporter.avatar, '') AS reporter_avatar,
           (c.id IS NOT NULL) AS card_exists
         FROM card_report r
         LEFT JOIN cards c ON c.type = r.type AND c.id = r.card_id
         LEFT JOIN users owner ON owner.type = r.type AND owner.id = c.user_id
         LEFT JOIN users reporter ON reporter.type = r.type AND reporter.id = r.reporter_id
         WHERE r.type = $1 AND ($2::text = 'all' OR r.status = $2::text)
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT $3 OFFSET $4`,
        [type, status, pageSize, offset],
      ),
    ])
    const countRow = countsResult.rows[0] as Record<string, number | string | null> | undefined
    const counts = {
      open: Number(countRow?.open_count ?? 0),
      resolved: Number(countRow?.resolved_count ?? 0),
      dismissed: Number(countRow?.dismissed_count ?? 0),
      all: Number(countRow?.all_count ?? 0),
    }
    const count =
      status === 'all'
        ? counts.all
        : status === 'open'
          ? counts.open
          : status === 'resolved'
            ? counts.resolved
            : counts.dismissed
    const data = listResult.rows.map((raw) => {
      const row = raw as Record<string, unknown>
      const title = String(row.card_title || '')
      const ownerName =
        String(row.owner_name || '').trim() ||
        (title.match(/(?:github\.com|gitee\.com)\/([^/]+)\//i)?.[1] ?? '') ||
        '未知作者'
      return {
        id: BigInt(String(row.id)),
        type: row.type as AuthType,
        cardId: BigInt(String(row.card_id)),
        cardTitle: title,
        cardExists: Boolean(row.card_exists),
        cardContext: String(row.card_context || ''),
        cardOwner: { name: ownerName, avatar: String(row.owner_avatar || '') },
        reporter: {
          name: String(row.reporter_name || '匿名用户'),
          avatar: String(row.reporter_avatar || ''),
        },
        reason: row.reason as CardReportReason,
        details: String(row.details || ''),
        status: row.status as CardReportStatus,
        resolutionNote: String(row.resolution_note || ''),
        createdAt: new Date(row.created_at as string),
        resolvedAt: row.resolved_at ? new Date(row.resolved_at as string) : null,
      } satisfies CardReportItem
    })
    return {
      count,
      counts,
      page: safePage,
      pageSize,
      pageCount: Math.ceil(count / pageSize),
      data,
    }
  }

  async resolveCardReport(
    type: AuthType,
    adminId: bigint,
    reportId: bigint,
    action: 'dismiss' | 'remove_card',
    note: string,
  ): Promise<{ status: 'resolved' | 'dismissed'; cardRemoved: boolean }> {
    return this.withTransaction(async (client) => {
      const found = await client.query(
        'SELECT * FROM card_report WHERE id = $1 AND type = $2 FOR UPDATE',
        [reportId.toString(), type],
      )
      if (!found.rows[0]) throw notFound('REPORT_NOT_FOUND', '举报记录不存在')
      const report = found.rows[0] as { id: string; card_id: string; status: string }
      if (report.status !== 'open') {
        throw conflict('REPORT_ALREADY_HANDLED', '这条举报已经处理过了。')
      }
      if (action === 'remove_card') {
        const deleted = await client.query(
          'DELETE FROM cards WHERE id = $1 AND type = $2 RETURNING id',
          [report.card_id, type],
        )
        const cardRemoved = (deleted.rowCount ?? 0) > 0
        await client.query(
          `UPDATE card_report
           SET status = 'resolved', resolution_note = $3, resolved_at = NOW(), resolved_by = $4
           WHERE type = $1 AND card_id = $2 AND status = 'open'`,
          [type, report.card_id, note || '项目已下架', adminId.toString()],
        )
        return { status: 'resolved', cardRemoved }
      }
      await client.query(
        `UPDATE card_report
         SET status = 'dismissed', resolution_note = $3, resolved_at = NOW(), resolved_by = $4
         WHERE id = $1 AND type = $2`,
        [reportId.toString(), type, note || '已核实，未发现违规', adminId.toString()],
      )
      return { status: 'dismissed', cardRemoved: false }
    })
  }

  async getUserBookmarkedCardIds(
    type: AuthType,
    userId: bigint,
  ): Promise<Set<string>> {
    const result = await this.pool.query(
      'SELECT card_id FROM user_bookmark WHERE type = $1 AND user_id = $2',
      [type, userId.toString()],
    )
    return new Set(
      (result.rows as { card_id: string }[]).map((row) => String(row.card_id)),
    )
  }

  async findUserBookmark(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `SELECT 1 FROM user_bookmark
       WHERE type = $1 AND user_id = $2 AND card_id = $3`,
      [type, userId.toString(), cardId.toString()],
    )
    return result.rowCount !== 0
  }

  /** 幂等收藏：只有卡片存在时才写入，重复收藏不报错。 */
  async addCardBookmark(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `INSERT INTO user_bookmark (type, user_id, card_id)
       SELECT $1, $2, $3
       WHERE EXISTS (
         SELECT 1 FROM cards WHERE type = $1 AND id = $3
       )
       ON CONFLICT (type, user_id, card_id) DO NOTHING`,
      [type, userId.toString(), cardId.toString()],
    )
    if (result.rowCount && result.rowCount > 0) return true
    return this.findUserBookmark(type, userId, cardId)
  }

  async removeCardBookmark(
    type: AuthType,
    userId: bigint,
    cardId: bigint,
  ): Promise<void> {
    await this.pool.query(
      `DELETE FROM user_bookmark
       WHERE type = $1 AND user_id = $2 AND card_id = $3`,
      [type, userId.toString(), cardId.toString()],
    )
  }

  /** 收藏数只统计当前仍存在的卡片，仓库被删除后不计入。 */
  async getBookmarkCount(type: AuthType, userId: bigint): Promise<number> {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS count
       FROM user_bookmark ub
       JOIN cards c ON c.type = ub.type AND c.id = ub.card_id
       WHERE ub.type = $1 AND ub.user_id = $2`,
      [type, userId.toString()],
    )
    return Number(result.rows[0]?.count ?? 0)
  }

  /** 我的收藏：按收藏时间倒序，只返回仍存在的仓库。 */
  async getBookmarkedCards(
    type: AuthType,
    userId: bigint,
    page: number,
  ): Promise<CardsPage> {
    const safePage = Math.max(1, Math.floor(page) || 1)
    const offset = (safePage - 1) * PAGE_SIZE
    const [listResult, countResult] = await Promise.all([
      this.pool.query(
        `SELECT c.*,
           COALESCE(owners.name, '') AS owner_name,
           COALESCE(owners.avatar, '') AS owner_avatar,
           (SELECT COUNT(*)::int FROM user_star us
            WHERE us.type = c.type AND us.card_id = c.id) AS star_count,
           (SELECT COUNT(*)::int FROM user_fork uf
            WHERE uf.type = c.type AND uf.card_id = c.id) AS fork_count
         FROM user_bookmark ub
         JOIN cards c ON c.type = ub.type AND c.id = ub.card_id
         LEFT JOIN users owners
           ON owners.type = c.type AND owners.id = c.user_id
         WHERE ub.type = $1 AND ub.user_id = $2
         ORDER BY ub.created_at DESC, c.id DESC
         LIMIT $3 OFFSET $4`,
        [type, userId.toString(), PAGE_SIZE, offset],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS count
         FROM user_bookmark ub
         JOIN cards c ON c.type = ub.type AND c.id = ub.card_id
         WHERE ub.type = $1 AND ub.user_id = $2`,
        [type, userId.toString()],
      ),
    ])
    return {
      count: Number(countResult.rows[0]?.count ?? 0),
      data: (listResult.rows as CardRow[]).map(toCard),
    }
  }

  async getUserStarred(type: AuthType, userId: bigint): Promise<UserStar[]> {
    const result = await this.pool.query(
      `SELECT us.*
       FROM user_star us
       JOIN cards c ON c.id = us.card_id AND c.type = us.type
       WHERE us.type = $1 AND us.user_id = $2
       ORDER BY us.created_at DESC`,
      [type, userId.toString()],
    )
    return (result.rows as UserStarRow[]).map(toUserStar)
  }

  /**
   * 回赞提醒：列出帮过我的 Star 的人，并附上对方当前还可以回赞的仓库。
   * - 对等规则：对方帮过我 claimCount 次，我至少要帮回去 returnedCount 次
   * - returned：returnedCount >= claimCount 时为 true
   * - card：对方当前发布、且我还没帮点过的仓库（没有则为 null）
   * - pending：还差回 Star 且对方有可回赞仓库的人数
   */
  async getReturnFavorites(
    type: AuthType,
    userId: bigint,
  ): Promise<ReturnFavoritesPage> {
    const params = [type, userId.toString()]
    const [listResult, countResult, pendingResult, seenResult, quotaState] = await Promise.all([
      this.pool.query(
        `WITH claims AS (
           SELECT us.user_id AS claimer_id,
                  COUNT(*)::int AS claim_count,
                  MAX(us.created_at) AS last_claimed_at
           FROM user_star us
           JOIN cards c
             ON c.id = us.card_id AND c.type = us.type AND c.user_id = us.author_id
           WHERE us.type = $1 AND us.author_id = $2
           GROUP BY us.user_id
         ),
         backs AS (
           SELECT us.author_id AS claimer_id,
                  COUNT(*)::int AS returned_count
           FROM user_star us
           JOIN cards c
             ON c.id = us.card_id AND c.type = us.type AND c.user_id = us.author_id
           WHERE us.type = $1 AND us.user_id = $2
           GROUP BY us.author_id
         ),
         enriched AS (
           SELECT c.claimer_id,
                  c.claim_count,
                  COALESCE(b.returned_count, 0)::int AS returned_count,
                  c.last_claimed_at,
                  u.name AS claimer_name,
                  u.avatar AS claimer_avatar,
                  (COALESCE(b.returned_count, 0) >= c.claim_count) AS returned,
                  card.id AS card_id,
                  card.title AS card_title,
                  card.context AS card_context,
                  card.updated_at AS card_updated_at
           FROM claims c
           JOIN users u ON u.type = $1 AND u.id = c.claimer_id
           LEFT JOIN backs b ON b.claimer_id = c.claimer_id
           LEFT JOIN LATERAL (
             SELECT c2.id,
                    c2.title,
                    c2.context,
                    c2.updated_at
             FROM cards c2
             WHERE c2.type = $1
               AND c2.user_id = c.claimer_id
               AND NOT EXISTS (
                 SELECT 1
                 FROM user_star mine
                 WHERE mine.type = $1
                   AND mine.user_id = $2
                   AND mine.card_id = c2.id
               )
             ORDER BY c2.updated_at DESC, c2.id DESC
             LIMIT 1
           ) card ON TRUE
         )
         SELECT *
         FROM enriched
         ORDER BY
           CASE WHEN NOT returned AND card_id IS NOT NULL THEN 0 ELSE 1 END,
           returned ASC,
           last_claimed_at DESC,
           claimer_id ASC
         LIMIT 50`,
        params,
      ),
      this.pool.query(
        `SELECT COUNT(DISTINCT us.user_id)::int AS count
         FROM user_star us
         JOIN cards c
           ON c.id = us.card_id AND c.type = us.type AND c.user_id = us.author_id
         WHERE us.type = $1 AND us.author_id = $2`,
        params,
      ),
      this.pool.query(
        `WITH claims AS (
           SELECT us.user_id AS claimer_id,
                  COUNT(*)::int AS claim_count
           FROM user_star us
           JOIN cards c
             ON c.id = us.card_id AND c.type = us.type AND c.user_id = us.author_id
           WHERE us.type = $1 AND us.author_id = $2
           GROUP BY us.user_id
         ),
         backs AS (
           SELECT us.author_id AS claimer_id,
                  COUNT(*)::int AS returned_count
           FROM user_star us
           JOIN cards c
             ON c.id = us.card_id AND c.type = us.type AND c.user_id = us.author_id
           WHERE us.type = $1 AND us.user_id = $2
           GROUP BY us.author_id
         )
         SELECT COUNT(*)::int AS count
         FROM claims c
         LEFT JOIN backs b ON b.claimer_id = c.claimer_id
         WHERE COALESCE(b.returned_count, 0) < c.claim_count
         AND EXISTS (
           SELECT 1
           FROM cards c2
           WHERE c2.type = $1
             AND c2.user_id = c.claimer_id
             AND NOT EXISTS (
               SELECT 1
               FROM user_star mine
               WHERE mine.type = $1
                 AND mine.user_id = $2
                 AND mine.card_id = c2.id
             )
         )`,
        params,
      ),
      this.pool.query(
        `SELECT return_reminder_seen_at
         FROM users
         WHERE type = $1 AND id = $2`,
        params,
      ),
      this.getStarQuota(type, userId),
    ])
    const seenAtRaw = seenResult.rows[0]?.return_reminder_seen_at as Date | string | null | undefined
    const seenAtMs = seenAtRaw ? new Date(seenAtRaw).getTime() : 0
    const data = (listResult.rows as ReturnFavoriteRow[]).map((row) =>
      toReturnFavorite(row, type),
    )
    const unseen = data.filter(
      (item) =>
        !item.returned &&
        item.card &&
        new Date(item.lastClaimedAt).getTime() > seenAtMs,
    )
    return {
      count: countResult.rows[0].count as number,
      pending: pendingResult.rows[0].count as number,
      unseen: unseen.length,
      unseenData: unseen.slice(0, 3),
      quota: quotaState.quota,
      data,
    }
  }

  /**
   * 每日 Star 配额（按北京时间自然日）与最近一次帮点时间；
   * 只统计通过星桥完成的 Star，用于站内风控护栏，不代表 GitHub / Gitee 的全局限额。
   */
  async getStarQuota(
    type: AuthType,
    userId: bigint,
  ): Promise<{ quota: StarQuota; lastStarAt: Date | null }> {
    const result = await this.pool.query(
      `WITH bounds AS (
         SELECT date_trunc('day', NOW() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai' AS day_start,
                (date_trunc('day', NOW() AT TIME ZONE 'Asia/Shanghai') + interval '1 day') AT TIME ZONE 'Asia/Shanghai' AS reset_at
       )
       SELECT
         COUNT(*) FILTER (WHERE us.created_at >= bounds.day_start)::int AS used,
         MAX(us.created_at) AS last_star_at,
         MAX(bounds.reset_at) AS reset_at
       FROM bounds
       LEFT JOIN user_star us ON us.type = $1 AND us.user_id = $2`,
      [type, userId.toString()],
    )
    const row = result.rows[0] as {
      used: number | string
      last_star_at: Date | string | null
      reset_at: Date | string
    }
    const used = Number(row?.used) || 0
    const limit = serviceConfig.starDailyLimit
    return {
      quota: {
        limit,
        used,
        remaining: Math.max(0, limit - used),
        resetAt: new Date(row?.reset_at ?? Date.now()),
      },
      lastStarAt: row?.last_star_at ? new Date(row.last_star_at) : null,
    }
  }

  /** 记下回赞提醒已看到的时间；之后新收到的 Star 才会再次弹提醒。 */
  async markReturnReminderSeen(type: AuthType, userId: bigint): Promise<Date> {
    const result = await this.pool.query(
      `UPDATE users
       SET return_reminder_seen_at = NOW()
       WHERE type = $1 AND id = $2
       RETURNING return_reminder_seen_at`,
      [type, userId.toString()],
    )
    const seenAt = result.rows[0]?.return_reminder_seen_at as Date | string | undefined
    return seenAt ? new Date(seenAt) : new Date()
  }

  /** 作者公开关注统计 + 当前登录者是否已关注（不返回用户 ID）。 */
  async getAuthorFollowState(
    type: AuthType,
    authorId: bigint,
    viewerId?: bigint,
  ): Promise<AuthorFollowStats> {
    const result = await this.pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM user_follow f
          JOIN users u ON u.type = f.type AND u.id = f.follower_id
          WHERE f.type = $1 AND f.followee_id = $2::bigint) AS follower_count,
         (SELECT COUNT(*)::int FROM user_follow f
          JOIN users u ON u.type = f.type AND u.id = f.followee_id
          WHERE f.type = $1 AND f.follower_id = $2::bigint
            AND EXISTS (
              SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
            )) AS following_count,
         CASE WHEN $3::bigint IS NULL THEN FALSE ELSE EXISTS (
           SELECT 1 FROM user_follow
           WHERE type = $1 AND follower_id = $3::bigint AND followee_id = $2::bigint
         ) END AS following`,
      [type, authorId.toString(), viewerId ? viewerId.toString() : null],
    )
    const row = result.rows[0] as Record<string, number | boolean | string | null>
    return {
      followerCount: Number(row?.follower_count ?? 0),
      followingCount: Number(row?.following_count ?? 0),
      following: Boolean(row?.following),
    }
  }

  /** 幂等关注作者；关注关系只按平台内账号 ID 保存，不改变 1:1 Star 语义。 */
  async followAuthor(
    type: AuthType,
    followerId: bigint,
    followeeId: bigint,
  ): Promise<AuthorFollowStats> {
    await this.pool.query(
      `INSERT INTO user_follow (type, follower_id, followee_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (type, follower_id, followee_id) DO NOTHING`,
      [type, followerId.toString(), followeeId.toString()],
    )
    return this.getAuthorFollowState(type, followeeId, followerId)
  }

  /** 幂等取消关注作者。 */
  async unfollowAuthor(
    type: AuthType,
    followerId: bigint,
    followeeId: bigint,
  ): Promise<AuthorFollowStats> {
    await this.pool.query(
      `DELETE FROM user_follow
       WHERE type = $1 AND follower_id = $2 AND followee_id = $3`,
      [type, followerId.toString(), followeeId.toString()],
    )
    return this.getAuthorFollowState(type, followeeId, followerId)
  }

  /**
   * 我关注的作者：只返回当前仍有公开项目的作者，按关注时间倒序分页；
   * 不返回任何用户 ID，附带作者公开项目数与关注者数量。
   */
  async getFollowingAuthors(
    type: AuthType,
    followerId: bigint,
    page = 1,
  ): Promise<FollowingAuthorsPage> {
    const pageSize = 10
    const safePage = Math.max(1, Math.floor(page) || 1)
    const offset = (safePage - 1) * pageSize
    const params = [type, followerId.toString()]
    const [listResult, countResult] = await Promise.all([
      this.pool.query(
        `SELECT u.name,
           u.avatar,
           (SELECT COUNT(*)::int FROM cards c
            WHERE c.type = u.type AND c.user_id = u.id) AS card_count,
           (SELECT COUNT(*)::int FROM user_follow fc
            WHERE fc.type = u.type AND fc.followee_id = u.id) AS follower_count,
           f.created_at AS followed_at
         FROM user_follow f
         JOIN users u ON u.type = f.type AND u.id = f.followee_id
         WHERE f.type = $1
           AND f.follower_id = $2::bigint
           AND EXISTS (
             SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
           )
         ORDER BY f.created_at DESC, u.name ASC
         LIMIT $3 OFFSET $4`,
        [...params, pageSize, offset],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS count
         FROM user_follow f
         JOIN users u ON u.type = f.type AND u.id = f.followee_id
         WHERE f.type = $1
           AND f.follower_id = $2::bigint
           AND EXISTS (
             SELECT 1 FROM cards c WHERE c.type = u.type AND c.user_id = u.id
           )`,
        params,
      ),
    ])
    const count = Number(countResult.rows[0]?.count ?? 0)
    const data: FollowingAuthorItem[] = (listResult.rows as FollowingAuthorRow[]).map((row) => ({
      name: String(row.name || '').trim() || '匿名作者',
      avatar: String(row.avatar || '').trim(),
      cardCount: Number(row.card_count ?? 0),
      followerCount: Number(row.follower_count ?? 0),
      followedAt: row.followed_at,
    }))
    return {
      count,
      page: safePage,
      pageSize,
      pageCount: Math.ceil(count / pageSize),
      data,
    }
  }

  /**
   * 广场最近互助动态：公开最近真实 Star / Fork 事件（按时间倒序，只含公开昵称与项目信息）。
   */
  async getRecentActivity(type: AuthType, limit = 20): Promise<RecentActivityFeed> {
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit) || 20))
    const result = await this.pool.query(
      `SELECT *
       FROM (
         SELECT 'star'::text AS event_type,
                us.card_id,
                us.type,
                c.title,
                c.context,
                us.created_at,
                COALESCE(actor.name, '匿名伙伴') AS actor_name,
                COALESCE(actor.avatar, '') AS actor_avatar
         FROM user_star us
         JOIN cards c ON c.type = us.type AND c.id = us.card_id
         LEFT JOIN users actor ON actor.type = us.type AND actor.id = us.user_id
         WHERE us.type = $1 AND c.user_id <> us.user_id
         UNION ALL
         SELECT 'fork'::text AS event_type,
                uf.card_id,
                uf.type,
                c.title,
                c.context,
                uf.created_at,
                COALESCE(actor.name, '匿名伙伴') AS actor_name,
                COALESCE(actor.avatar, '') AS actor_avatar
         FROM user_fork uf
         JOIN cards c ON c.type = uf.type AND c.id = uf.card_id
         LEFT JOIN users actor ON actor.type = uf.type AND actor.id = uf.user_id
         WHERE uf.type = $1 AND c.user_id <> uf.user_id
       ) events
       ORDER BY created_at DESC, card_id DESC, event_type DESC
       LIMIT $2`,
      [type, safeLimit],
    )
    const data: RecentActivityItem[] = (result.rows as RecentActivityRow[]).map((row) => ({
      eventType: row.event_type,
      cardId: BigInt(row.card_id),
      type: row.type,
      title: row.title,
      context: row.context ?? '',
      actor: {
        name: (row.actor_name || '').trim() || '匿名伙伴',
        avatar: (row.actor_avatar || '').trim(),
      },
      createdAt: row.created_at,
    }))
    return { count: data.length, data }
  }
}
