import axios from 'axios'
import { requestGithub } from './platform_http'

function logPlatformError(
  action: string,
  platform: string,
  err: unknown,
): void {
  if (axios.isAxiosError(err)) {
    console.error(
      `[${action}/${platform}] request failed`,
      err.response?.status,
      err.response?.data,
    )
  } else {
    console.error(`[${action}/${platform}] request failed`, err)
  }
}

export async function starOnGitHub(token: string, fullName: string): Promise<boolean> {
  try {
    await requestGithub((client) =>
      client.put(`https://api.github.com/user/starred/${fullName}`, null, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Length': '0',
        },
        timeout: 15_000,
      }),
    )
    return true
  } catch (err) {
    logPlatformError('star', 'GitHub', err)
    return false
  }
}

export async function starOnGitee(token: string, fullName: string): Promise<boolean> {
  try {
    await axios.put(`https://gitee.com/api/v5/user/starred/${fullName}`, null, {
      // Gitee API v5 文档使用 access_token 查询参数认证
      params: { access_token: token },
      headers: {
        Accept: 'application/json',
        'Content-Length': '0',
        'User-Agent': 'StarBridge',
      },
      timeout: 10_000,
    })
    return true
  } catch (err) {
    logPlatformError('star', 'Gitee', err)
    return false
  }
}

export async function forkOnGitHub(token: string, fullName: string): Promise<boolean> {
  try {
    await requestGithub((client) =>
      client.post(
        `https://api.github.com/repos/${fullName}/forks`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          timeout: 15_000,
        },
      ),
    )
    return true
  } catch (err) {
    logPlatformError('fork', 'GitHub', err)
    return false
  }
}

export async function forkOnGitee(token: string, fullName: string): Promise<boolean> {
  try {
    await axios.post(`https://gitee.com/api/v5/repos/${fullName}/forks`, null, {
      params: { access_token: token },
      headers: {
        Accept: 'application/json',
        'Content-Length': '0',
        'User-Agent': 'StarBridge',
      },
      timeout: 15_000,
    })
    return true
  } catch (err) {
    logPlatformError('fork', 'Gitee', err)
    return false
  }
}
