#!/usr/bin/env bash
# 发布后校验：检查 /api/health 基础状态与（启用 HEALTH_DETAILS=1 时的）版本/提交/运行时长，
# 可选把构建信息追加到部署日志。不会输出任何密钥、环境变量或内部错误信息。
set -euo pipefail

BASE_URL="${1:-https://starbridge.badhope.top}"
EXPECTED_VERSION="${2:-}"
RELEASE_LOG="${RELEASE_LOG:-}"

BODY="$(curl -fsS --max-time 10 "${BASE_URL%/}/api/health")"
LINE="$(node -e '
  const [body, expected, base] = process.argv.slice(1)
  let data
  try { data = JSON.parse(body) } catch { console.error("health 响应不是合法 JSON"); process.exit(1) }
  if (data.status !== "ok" || data.service !== "starbridge-backend") {
    console.error("health 状态异常:", data.status || "unknown")
    process.exit(1)
  }
  if (expected) {
    if (!data.version) { console.error("服务未开启 HEALTH_DETAILS，无法核对版本"); process.exit(1) }
    if (data.version !== expected) { console.error(`版本不一致: 期望 ${expected}, 实际 ${data.version}`); process.exit(1) }
  }
  const info = [
    new Date().toISOString(),
    "release verified",
    `base=${base}`,
    `status=${data.status}`,
    data.version ? `version=${data.version}` : "version=unreported",
    data.commit ? `commit=${data.commit}` : "",
    typeof data.uptimeSeconds === "number" ? `uptime=${data.uptimeSeconds}s` : "",
    data.database && typeof data.database.latencyMs === "number" ? `db=${data.database.latencyMs}ms` : ""
  ].filter(Boolean).join(" ")
  console.log(info)
' "$BODY" "$EXPECTED_VERSION" "${BASE_URL%/}")"

if [[ -n "$RELEASE_LOG" ]]; then
  printf '%s\n' "$LINE" >> "$RELEASE_LOG"
fi
printf '%s\n' "$LINE"
