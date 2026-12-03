import { isMap, parseDocument } from 'yaml'

export type ProxyPreview = { name: string; type: string; server?: string; port?: number }
export type ProxyGroupPreview = { name: string; type: string; proxies: string[] }
export type ProxyConfigPreview = { proxies: ProxyPreview[]; groups: ProxyGroupPreview[]; warnings: string[]; error?: string }

/** Extract display-only proxy metadata from a locally stored Clash YAML profile. */
export function readProxyConfigPreview(source: string): ProxyConfigPreview {
  try {
    const document = parseDocument(source, { uniqueKeys: true })
    if (document.errors.length > 0) return { proxies: [], groups: [], warnings: [], error: document.errors[0].message }
    const root = document.toJSON() as Record<string, unknown> | null
    if (!root || typeof root !== 'object' || Array.isArray(root)) return { proxies: [], groups: [], warnings: [], error: '配置根节点不是键值映射' }
    const proxies = Array.isArray(root.proxies) ? root.proxies : []
    const groups = Array.isArray(root['proxy-groups']) ? root['proxy-groups'] : []
    const parsedProxies: ProxyPreview[] = proxies.flatMap((item): ProxyPreview[] => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const value = item as Record<string, unknown>
        if (typeof value.name !== 'string') return []
        return [{ name: value.name, type: typeof value.type === 'string' ? value.type : '未知类型', ...(typeof value.server === 'string' ? { server: value.server } : {}), ...(typeof value.port === 'number' ? { port: value.port } : {}) }]
      })
    const parsedGroups: ProxyGroupPreview[] = groups.flatMap((item): ProxyGroupPreview[] => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const value = item as Record<string, unknown>
        if (typeof value.name !== 'string') return []
        return [{ name: value.name, type: typeof value.type === 'string' ? value.type : '未知类型', proxies: Array.isArray(value.proxies) ? value.proxies.filter((name): name is string => typeof name === 'string') : [] }]
      })
    const names = new Set([...parsedProxies.map(item => item.name), ...parsedGroups.map(item => item.name)])
    const builtIns = new Set(['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE', 'GLOBAL'])
    const allNames = [...parsedProxies.map(item => item.name), ...parsedGroups.map(item => item.name)]
    const duplicates = allNames.filter((name, index) => allNames.indexOf(name) !== index)
    const warnings: string[] = []
    if (duplicates.length) warnings.push(`存在重复名称：${[...new Set(duplicates)].join('、')}`)
    for (const group of parsedGroups) {
      const missing = group.proxies.filter(name => !names.has(name) && !builtIns.has(name))
      if (missing.length) warnings.push(`代理组「${group.name}」引用了未定义项目：${[...new Set(missing)].join('、')}`)
      if (group.proxies.length === 0) warnings.push(`代理组「${group.name}」没有成员`)
    }
    return { proxies: parsedProxies, groups: parsedGroups, warnings }
  } catch (error) {
    return { proxies: [], groups: [], warnings: [], error: error instanceof Error ? error.message : '无法解析配置文件' }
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
