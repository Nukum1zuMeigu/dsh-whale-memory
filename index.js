// dsh-whale-memory 的 DSH 插件入口只剩一件事：
// 给助手私有 MCP 工具（mcp__whale-memory__*）做权限 guard，只允许原 QQ 预设使用。
//
// 明确不做：
// - 不注册任何工具（工具由 QQ 侧 MCP server 提供）
// - 不注入 systemPrompt、不自动收记/回捞
// - 不加载工作工具、不派工、不操作桌面
//
// 记忆实现位于 ./lib/whale-memory.mjs；写入契约位于 ./lib/memory-contract.mjs。

export const name = 'whale-memory'
export const inject = ['tools']

const QQ_PRESET_RE = /^qq-chat(?:$|-)/i

function headerPreset(session) {
  return String(session?.header?.agentPreset ?? '').trim()
}

function presetOf(ctx, session) {
  try {
    const registry = typeof ctx.get === 'function' ? ctx.get('agentPresets') : undefined
    const projected = registry?.presetForSession?.(session)
    if (projected) return String(projected).trim()
  } catch { return '' }
  return headerPreset(session)
}

export function isQQPreset(preset) {
  return QQ_PRESET_RE.test(String(preset ?? ''))
}

/** 给 test 用的纯判定：只有带 QQ 预设的会话可以调用助手私有记忆 MCP。 */
export function guardDecision(ctx, exec) {
  const name = String(exec?.name ?? '')
  if (!name.startsWith('mcp__whale-memory__')) return undefined
  const preset = presetOf(ctx, exec?.agent?.session)
  if (isQQPreset(preset)) return undefined
  return '助手私有记忆 MCP 只允许原 QQ 预设使用；当前会话无权访问。'
}

export function apply(ctx, config = {}) {
  if (config.guard === false) throw new Error('助手私有记忆必须启用权限检查')
  const tools = ctx.get?.('tools')
  if (typeof tools?.guard !== 'function') throw new Error('缺少 tools.guard，助手私有记忆权限检查未能安装')
  const install = () => tools.guard((exec) => guardDecision(ctx, exec))
  if (typeof ctx.effect === 'function') ctx.effect(install)
  else install()
}
