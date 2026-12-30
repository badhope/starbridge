export type AuthType = 'GitHub' | 'Gitee'

export const AUTH_TYPES: AuthType[] = ['GitHub', 'Gitee']

export function isAuthType(value: unknown): value is AuthType {
  return value === 'GitHub' || value === 'Gitee'
}

export interface User {
  id: bigint
  type: AuthType
  name: string
  avatar: string
  createdAt: Date
  updatedAt: Date
}

export interface CardOwner {
  name: string
  avatar: string
}

export interface CardHelper {
  name: string
  avatar: string
  createdAt: Date
}

export interface CardHelpers {
  starHelpers: CardHelper[]
  forkHelpers: CardHelper[]
}

export interface RepoMeta {
  description: string
  language: string
  stars: number
  forks: number
  topics: string[]
  homepage: string
  pushedAt: string | null
  archived: boolean
}

export interface Card {
  id: bigint
  type: AuthType
  userId: bigint
  title: string
  context: string
  starCount: number
  forkCount: number
  repo: RepoMeta | null
  /** 仅内部用来判断元数据是否需要刷新，不对外输出 */
  repoMetaAt?: Date | null
  /** 最近一次元数据刷新是否失败（失败后保留旧快照，10 分钟后再试） */
  repoMetaFailed?: boolean
  owner?: CardOwner
  createdAt: Date
  updatedAt: Date
}

export interface CardGroupInternal {
  userId: bigint
  owner: CardOwner
  cards: Card[]
}

export interface GroupedCardsPage {
  count: number
  ownerCount: number
  pageSize: number
  groups: CardGroupInternal[]
}

export interface UserStar {
  id: bigint
  type: AuthType
  userId: bigint
  cardId: bigint
  cardTitle: string
  authorId: bigint
  createdAt: Date
}

export interface ReturnFavoriteCard {
  id: bigint
  title: string
  context: string
  updatedAt: Date
}

export interface ReturnFavoriteItem {
  claimer: {
    id: bigint
    type: AuthType
    name: string
    avatar: string
  }
  claimCount: number
  returnedCount: number
  lastClaimedAt: Date
  returned: boolean
  card: ReturnFavoriteCard | null
}

export interface StarQuota {
  limit: number
  used: number
  remaining: number
  resetAt: Date
}

export interface ReturnFavoritesPage {
  count: number
  pending: number
  unseen: number
  unseenData: ReturnFavoriteItem[]
  quota: StarQuota
  data: ReturnFavoriteItem[]
}

export interface UserSummary {
  cardCount: number
  receivedStars: number
  receivedForks: number
  givenStars: number
  givenForks: number
  platformStars: number
  platformForks: number
}

export interface ActivityItem {
  cardId: bigint
  type: AuthType
  title: string
  context: string
  owner: CardOwner
  starCount: number
  forkCount: number
  createdAt: Date
}

export interface UserActivity {
  stars: ActivityItem[]
  forks: ActivityItem[]
}

export interface ReceivedActivityItem {
  cardId: bigint
  type: AuthType
  title: string
  context: string
  actor: CardOwner
  createdAt: Date
}

export interface ReceivedActivity {
  stars: ReceivedActivityItem[]
  forks: ReceivedActivityItem[]
}

export type NotificationEventType = 'star' | 'fork' | 'project'
export type NotificationFilter = 'all' | 'unread' | NotificationEventType

export interface NotificationItem {
  eventKey: string
  eventType: NotificationEventType
  type: AuthType
  cardId: bigint
  title: string
  context: string
  actor: CardOwner
  createdAt: Date
  read: boolean
}

export interface NotificationGroup {
  cardId: bigint
  type: AuthType
  title: string
  context: string
  totalCount: number
  unreadCount: number
  actorCount: number
  latestAt: Date
  latestEventKey: string
  latestEventType: NotificationEventType
  actors: CardOwner[]
  read: boolean
}

export interface NotificationFeed {
  count: number
  unreadCount: number
  counts: {
    all: number
    star: number
    fork: number
    project: number
    unread: number
  }
  page: number
  pageSize: number
  pageCount: number
  data: NotificationItem[]
  grouped?: boolean
  groups?: NotificationGroup[]
}

export interface CardTrendPoint {
  date: string
  stars: number
  forks: number
}

/** 近 N 天站内真实 Star/Fork 新增（按北京时间自然日聚合，不伪造历史）。 */
export interface CardTrend {
  days: number
  stars: number
  forks: number
  points: CardTrendPoint[]
}

export const CARD_REPORT_REASONS = [
  'spam',
  'fake_repo',
  'wrong_owner',
  'abuse',
  'other',
] as const

export type CardReportReason = (typeof CARD_REPORT_REASONS)[number]
export type CardReportStatus = 'open' | 'resolved' | 'dismissed'

export interface CardReportItem {
  id: bigint
  type: AuthType
  cardId: bigint
  cardTitle: string
  cardExists: boolean
  cardContext: string
  cardOwner: CardOwner
  reporter: CardOwner
  reason: CardReportReason
  details: string
  status: CardReportStatus
  resolutionNote: string
  createdAt: Date
  resolvedAt: Date | null
}

export interface CardReportFeed {
  count: number
  counts: {
    open: number
    resolved: number
    dismissed: number
    all: number
  }
  page: number
  pageSize: number
  pageCount: number
  data: CardReportItem[]
}


export interface AuthorFollowStats {
  followerCount: number
  followingCount: number
  following: boolean
}

export interface FollowingAuthorItem {
  name: string
  avatar: string
  cardCount: number
  followerCount: number
  followedAt: Date
}

export interface FollowingAuthorsPage {
  count: number
  page: number
  pageSize: number
  pageCount: number
  data: FollowingAuthorItem[]
}

export interface RecentActivityItem {
  eventType: 'star' | 'fork'
  cardId: bigint
  type: AuthType
  title: string
  context: string
  actor: CardOwner
  createdAt: Date
}

export interface RecentActivityFeed {
  count: number
  data: RecentActivityItem[]
}
