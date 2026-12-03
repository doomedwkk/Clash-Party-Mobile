import { isMap, parseDocument } from 'yaml'

export type ProxyPreview = { name: string; type: string; server?: string; port?: number }
export type ProxyGroupPreview = { name: string; type: string; proxies: string[] }
export type ProxyConfigPreview = { proxies: ProxyPreview[]; groups: ProxyGroupPreview[]; error?: string }

/** Extract display-only proxy metadata from a locally stored Clash YAML profile. */
export function readProxyConfigPreview(source: string): ProxyConfigPreview {
  try {
    const document = parseDocument(source, { uniqueKeys: true })
    if (document.errors.length > 0) return { proxies: [], groups: [], error: document.errors[0].message }
    const root = document.toJSON() as Record<string, unknown> | null
    if (!root || typeof root !== 'object' || Array.isArray(root)) return { proxies: [], groups: [], error: '配置根节点不是键值映射' }
    const proxies = Array.isArray(root.proxies) ? root.proxies : []
    const groups = Array.isArray(root['proxy-groups']) ? root['proxy-groups'] : []
    return {
      proxies: proxies.flatMap((item): ProxyPreview[] => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const value = item as Record<string, unknown>
        if (typeof value.name !== 'string') return []
        return [{ name: value.name, type: typeof value.type === 'string' ? value.type : '未知类型', ...(typeof value.server === 'string' ? { server: value.server } : {}), ...(typeof value.port === 'number' ? { port: value.port } : {}) }]
      }),
      groups: groups.flatMap((item): ProxyGroupPreview[] => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const value = item as Record<string, unknown>
        if (typeof value.name !== 'string') return []
        return [{ name: value.name, type: typeof value.type === 'string' ? value.type : '未知类型', proxies: Array.isArray(value.proxies) ? value.proxies.filter((name): name is string => typeof name === 'string') : [] }]
      })
    }
  } catch (error) {
    return { proxies: [], groups: [], error: error instanceof Error ? error.message : '无法解析配置文件' }
  }
}


export type YamlValidationResult = {
  valid: boolean
  message: string
}

/**
 * Checks YAML syntax and requires a mapping at the document root.
 * This does not validate Mihomo-specific options or runtime compatibility.
 */
export function validateYamlSyntax(source: string): YamlValidationResult {
  const document = parseDocument(source, { uniqueKeys: true })

  if (document.errors.length > 0) {
    return {
      valid: false,
      message: document.errors[0].message
    }
  }

  if (!isMap(document.contents)) {
    return {
      valid: false,
      message: '配置根节点必须是 YAML 键值映射（例如 mixed-port: 7890）'
    }
  }

  return {
    valid: true,
    message: 'YAML 语法检查通过；尚未执行 Mihomo 配置语义校验'
  }
}
