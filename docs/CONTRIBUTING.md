# 参与 StarBridge 星桥

星桥欢迎任何让这个互助社区更可靠、更好用的小改动。不需要一上来就写大功能：修一处文案、补一条测试、把一个边界问题说清楚，都算贡献。

## 第一次参与，先选一个小目标

- 读一遍 [README](../README.md) 与 [使用公约与免责声明](COMMUNITY_POLICY.md)，确认改动符合「真实用户、真实点击、1:1 回赞、不刷量」的定位。
- 在仓库 Issues 里找 `good first issue` / `help wanted`；没有合适的，也可以先提 issue 描述你遇到的问题。
- 不会写代码也可以帮：补充复现步骤、确认文档是否说清楚、检查手机端与桌面端显示、指出文案歧义。
- 一次只做一件小事，范围越小越容易被 review 和合并。

## 本地开发与测试

```bash
# 后端
cd backend
npm ci
npm run typecheck
npm run build
npm run dev

# 前端（另开一个终端）
cd frontend
npm ci
npm run dev
```

- 需要真实数据库时可用仓库根目录的 `docker-compose.yml` 启动 PostgreSQL；只改前端/模板时可以先不连数据库。
- 提交前至少跑：后端 `npm run typecheck`、`npm run build`、`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`；前端 `npm run build`。
- 涉及接口、公开页、徽章、数据卡或权限逻辑的改动，请同步补充 `backend/scripts/smoke-test.mjs` 断言（CI 会用 PostgreSQL 跑完整冒烟）。
- 涉及界面改动时，请在桌面宽度与 390px 左右移动宽度各看一遍，确认没有横向溢出。

## 分支、提交与 Pull Request

1. 从 `main` 新建分支，名称写清用途，例如 `feat/data-card-theme`、`fix/mobile-overflow`。
2. 提交信息用一句话说清「做了什么」，例如 `feat: README 数据卡支持亮色主题`；不要把无关改动塞进同一个提交。
3. 不要提交 `.env`、Token、Cookie、私钥或真实用户信息。
4. Pull Request 描述里写清：改了什么、为什么、怎么验证、是否影响旧行为；涉及界面变化请附桌面/移动截图。
5. 提交后保持耐心：维护者可能请补测试或调整文案，按意见改完直接推送到同一分支即可。

## 怎么写一个有用的 Issue

- 先搜一下是否已有相同问题，避免重复。
- 写清环境（桌面/手机、浏览器或客户端版本）、复现步骤、实际结果、期望结果；能附截图就附截图。
- 如果是安全或隐私问题，不要公开粘贴 Token、Cookie、手机号或完整分享链接里的敏感参数；先按下方方式联系维护者。

## 行为准则与安全

- 参与讨论请遵守 [星桥使用公约与免责声明](COMMUNITY_POLICY.md)：不人身攻击、不刷量、不买卖 Star 或排名、不冒充他人。
- 发现刷量、滥用、隐私泄漏或安全漏洞，请通过仓库 Issues 或维护者公开联系方式私下告知，不要在公开区扩散可利用细节。
- 维护者会尽量在合理时间内回应；对违反公约的行为可删除内容、限制账号或停止服务。

## 不做的方向

- 不加入自动点 Star、批量回赞、买星、付费加权、机器人互赞或任何绕过平台风控的能力。
- 不重新引入旧版星币 / 悬赏 / 交易币种机制，也不保留无意义的旧兼容层。
- 不把密钥、真实 `.env`、私人备份或用户隐私写进仓库或日志。
