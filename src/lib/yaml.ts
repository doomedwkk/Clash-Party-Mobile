import { isMap, parseDocument } from 'yaml'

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
