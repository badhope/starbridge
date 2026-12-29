import { getRepoFullName } from './share.js'

/**
 * 项目贡献入口：只拼官方仓库的 issues / pulls 链接，不抓取、不代操作。
 * GitHub 用 label 查询直达 good first issue；Gitee 不支持同样的查询语法时回退到 issues 列表。
 */
export function getContributionLinks(card) {
  const fullName = getRepoFullName(card?.title)
  const [owner, repo] = fullName.split('/')
  if (!owner || !repo) return null
  const type = card?.type === 'Gitee' ? 'Gitee' : 'GitHub'
  const base =
    type === 'Gitee'
      ? `https://gitee.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      : `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  const issuesUrl = `${base}/issues`
  const goodFirstUrl =
    type === 'GitHub'
      ? `${issuesUrl}?q=${encodeURIComponent('is:issue is:open label:"good first issue"')}`
      : issuesUrl
  return {
    type,
    repoUrl: base,
    issuesUrl,
    goodFirstUrl,
    goodFirstLabel: type === 'GitHub' ? '找 good first issue' : '看看 issues',
    newIssueUrl: `${base}/issues/new`,
    pullsUrl: `${base}/pulls`,
  }
}
