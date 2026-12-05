import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { readProxyConfigPreview, validateYamlSyntax } from './lib/yaml'

type RuntimeInfo = {
  platform: string
  osVersion: string
  architecture: string
  mihomoEmbedded: boolean
  vpnTunnelReady: boolean
  statusMessage: string
}

type Page = 'overview' | 'proxies' | 'profiles' | 'connections' | 'logs' | 'settings'

const navigation: { id: Page; label: string; icon: string }[] = [
  { id: 'overview', label: '概览', icon: '◫' },
  { id: 'proxies', label: '代理', icon: '⇄' },
  { id: 'profiles', label: '配置', icon: '▤' },
  { id: 'connections', label: '连接', icon: '⌁' },
  { id: 'logs', label: '日志', icon: '≡' },
  { id: 'settings', label: '设置', icon: '⚙' }
]

type TrafficSnapshot = { up: number; down: number }
type LiveConnection = {
  id: string
  upload?: number
  download?: number
  chains?: string[]
  rule?: string
  rulePayload?: string
  start?: string
  metadata?: {
    network?: string
    type?: string
    host?: string
    destinationIP?: string
    destinationPort?: string
    sourceIP?: string
    sourcePort?: string
    process?: string
    processPath?: string
  }
}

async function invokeCoreAction(method: string, data = ''): Promise<any> {
  const response = await invoke<{ raw: string }>('plugin:clash-core|invoke_action', { method, data })
  if (!response.raw) throw new Error('Mihomo 没有返回结果')
  const envelope = JSON.parse(response.raw) as { code?: number; data?: any; Code?: number; Data?: any }
  const code = envelope.code ?? envelope.Code
  const resultData = envelope.data ?? envelope.Data
  if (code !== 0) throw new Error(String(resultData ?? 'Mihomo action failed'))
  return resultData
}

function decodeActionData(value: any): any {
  return typeof value === 'string' ? JSON.parse(value) : value
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let amount = value
  let unit = 0
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit++ }
  return `${amount.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

function formatRate(value: number): string {
  return `${formatBytes(value)}/s`
}

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [runtimeInfo, setRuntimeInfo] = useState<RuntimeInfo | null>(null)
  const [runtimeError, setRuntimeError] = useState('正在检测原生运行环境…')

  useEffect(() => {
    let mounted = true
    invoke<RuntimeInfo>('plugin:clash-core|get_runtime_info')
      .then(info => {
        if (mounted) {
          setRuntimeInfo(info)
          setRuntimeError('')
        }
      })
      .catch(() => {
        if (mounted) setRuntimeError('原生桥接未响应；如果当前是浏览器预览，这是正常的。')
      })
    return () => { mounted = false }
  }, [])

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div>
            <div className="brand-title">Clash Party</div>
            <div className="brand-subtitle">MOBILE</div>
          </div>
        </div>
        <div className="engine-state"><span className="state-dot" /> {runtimeInfo ? (runtimeInfo.vpnTunnelReady ? 'VPN 已就绪' : '原生桥接已连接') : '内核未连接'}</div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="nav-caption">工作区</div>
          {navigation.map((item) => (
            <button
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              key={item.id}
              onClick={() => setPage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
          <div className="sidebar-footer">
            <span className="state-dot muted" />
            <span>移动端开发预览</span>
          </div>
        </aside>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">CLASH PARTY MOBILE</div>
              <h1>{navigation.find((item) => item.id === page)?.label}</h1>
            </div>
            <button className="icon-button" aria-label="更多选项">···</button>
          </div>

          {page === 'overview' && <Overview onNavigate={setPage} runtimeInfo={runtimeInfo} runtimeError={runtimeError} />}
          {page === 'proxies' && <ProxyPreviewPage />}
          {page === 'profiles' && <ProfileManager />}
          {page === 'connections' && <ConnectionsPage />}
          {page === 'logs' && <LogsPage />}
          {page === 'settings' && <EmptyPage title="应用设置" description="DNS、规则、网络和外观设置将在此实现。" />}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="主导航">
        {navigation.map((item) => (
          <button
            className={page === item.id ? 'bottom-item active' : 'bottom-item'}
            key={item.id}
            onClick={() => setPage(item.id)}
          >
            <span>{item.icon}</span>
            <small>{item.label}</small>
          </button>
        ))}
      </nav>
    </div>
  )
}

function Overview({ onNavigate, runtimeInfo, runtimeError }: { onNavigate: (page: Page) => void; runtimeInfo: RuntimeInfo | null; runtimeError: string }) {
  const [vpnBusy, setVpnBusy] = useState(false)
  const [vpnMessage, setVpnMessage] = useState('尚未启动')
  const [vpnRunning, setVpnRunning] = useState(false)
  const [vpnStarting, setVpnStarting] = useState(false)
  const [traffic, setTraffic] = useState<TrafficSnapshot | null>(null)
  const [totalTraffic, setTotalTraffic] = useState<TrafficSnapshot | null>(null)

  useEffect(() => {
    if (runtimeInfo?.platform !== 'android') return
    let active = true
    const refreshTraffic = async () => {
      try {
        const status = await invoke<{ running: boolean; starting?: boolean; error?: string }>('plugin:clash-core|get_vpn_status')
        if (active) {
          setVpnRunning(status.running)
          setVpnStarting(Boolean(status.starting))
          if (status.error) setVpnMessage(status.error)
          else if (status.starting) setVpnMessage('Mihomo 正在初始化并建立 TUN 隧道…')
          else if (status.running) setVpnMessage('代理服务正在运行')
          else setVpnMessage('代理服务未运行')
        }
        if (!status.running) {
          if (active) { setTraffic(null); setTotalTraffic(null) }
          return
        }
        const [current, total] = await Promise.all([
          invokeCoreAction('getTraffic'),
          invokeCoreAction('getTotalTraffic')
        ])
        const currentData = decodeActionData(current) as TrafficSnapshot
        const totalData = decodeActionData(total) as TrafficSnapshot
        if (active) {
          setTraffic({ up: Number(currentData.up) || 0, down: Number(currentData.down) || 0 })
          setTotalTraffic({ up: Number(totalData.up) || 0, down: Number(totalData.down) || 0 })
        }
      } catch {
        if (active) { setTraffic(null); setTotalTraffic(null) }
      }
    }
    void refreshTraffic()
    const timer = window.setInterval(() => { void refreshTraffic() }, 1000)
    return () => { active = false; window.clearInterval(timer) }
  }, [runtimeInfo?.platform])

  async function toggleVpn() {
    if (vpnBusy) return
    setVpnBusy(true)
    try {
      if (vpnRunning) {
        await invoke('plugin:clash-core|stop_vpn')
        setVpnRunning(false)
        setVpnMessage('已提交停止请求')
      } else {
        const profiles = JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[]
        const selectedProfileId = localStorage.getItem('clash-party-mobile-selected-profile')
        const profile = profiles.find(item => item.id === selectedProfileId) ?? profiles[0]
        if (!profile?.content?.trim()) {
          setVpnMessage('请先在「配置」页面选择或导入 YAML 配置')
          return
        }
        const permission = await invoke<{ granted: boolean }>('plugin:clash-core|request_vpn_permission')
        if (!permission.granted) {
          setVpnMessage('未获得系统 VPN 授权')
          return
        }
        await invoke('plugin:clash-core|start_vpn', { config: profile.content })
        setVpnMessage('启动请求已提交，正在等待原生服务状态…')
      }
    } catch (error) {
      setVpnMessage(String(error))
    } finally {
      setVpnBusy(false)
    }
  }

  return (
    <div className="content-stack">
      <section className="hero-card">
        <div className="hero-topline">
          <span className="pill"><span className="state-dot" /> {vpnStarting ? "正在启动" : vpnRunning ? "运行中" : "尚未启动"}</span>
          <span className="muted-text">Mihomo Core</span>
        </div>
        <div className="hero-title">{vpnStarting ? '代理服务正在启动' : vpnRunning ? '代理服务运行中' : '代理服务未运行'}</div>
        <p>{vpnMessage}。{runtimeInfo?.platform === 'ios'
          ? 'iOS Packet Tunnel 尚未接入，当前版本不能启动 iPhone VPN。'
          : 'Android 端将请求系统 VPN 授权，并使用当前选中的配置启动 Mihomo。'}</p>
        {runtimeInfo?.platform === 'android'
          ? <button className="primary-button" onClick={() => void toggleVpn()} disabled={vpnBusy || vpnStarting}>{vpnBusy ? '请稍候…' : vpnStarting ? '正在启动…' : vpnRunning ? '停止代理服务' : '启动代理服务'}</button>
          : <button className="primary-button" disabled>{runtimeInfo?.platform === 'ios' ? 'iOS Packet Tunnel 尚未接入' : '原生 VPN 接口不可用'}</button>}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div><h2>原生运行环境</h2><p>Android / iOS 桥接检测</p></div>
          <span className="coming-soon">{runtimeInfo ? '已连接' : '检测中'}</span>
        </div>
        {runtimeInfo ? (
          <>
            <div className="stat-label">{runtimeInfo.platform} · {runtimeInfo.osVersion} · {runtimeInfo.architecture}</div>
            <p className="muted-text">{runtimeInfo.statusMessage}</p>
            <p className="muted-text">Mihomo 内核：{runtimeInfo.mihomoEmbedded ? '已嵌入' : '未嵌入'}；VPN 隧道：{runtimeInfo.vpnTunnelReady ? '已就绪' : '未就绪'}</p>
          </>
        ) : <p className="muted-text">{runtimeError}</p>}
      </section>

      <section className="stats-grid">
        <StatCard label="上传速度" value={traffic ? formatRate(traffic.up) : '—'} unit="实时速率" />
        <StatCard label="下载速度" value={traffic ? formatRate(traffic.down) : '—'} unit="实时速率" />
        <StatCard label="累计上传" value={totalTraffic ? formatBytes(totalTraffic.up) : '—'} unit="本次内核运行" />
        <StatCard label="累计下载" value={totalTraffic ? formatBytes(totalTraffic.down) : '—'} unit="本次内核运行" />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>快速访问</h2>
            <p>常用功能入口</p>
          </div>
        </div>
        <div className="quick-grid">
          <QuickAction icon="⇄" title="代理节点" onClick={() => onNavigate('proxies')} />
          <QuickAction icon="▤" title="配置管理" onClick={() => onNavigate('profiles')} />
          <QuickAction icon="⌁" title="活动连接" onClick={() => onNavigate('connections')} />
          <QuickAction icon="⚙" title="应用设置" onClick={() => onNavigate('settings')} />
        </div>
      </section>

      <section className="notice">
        <strong>开发状态</strong>
        <p>Android 已接入 Mihomo 与 VpnService，但当前源码改动尚待新 APK 构建和真机流量验证；iOS Packet Tunnel 扩展仍在开发中。</p>
      </section>
    </div>
  )
}

function StatCard({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-unit">{unit}</div>
    </div>
  )
}

function QuickAction({ icon, title, onClick }: { icon: string; title: string; onClick: () => void }) {
  return (
    <button className="quick-action" onClick={onClick}>
      <span className="quick-icon">{icon}</span>
      <span>{title}</span>
      <span className="quick-arrow">›</span>
    </button>
  )
}


type StoredProfile = { id: string; name: string; content: string; updatedAt: string; sourceUrl?: string }

function ProfileManager() {
  const [profiles, setProfiles] = useState<StoredProfile[]>(() => {
    try { return JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[] }
    catch { return [] }
  })
  const [selected, setSelected] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('clash-party-mobile-selected-profile')
      const stored = JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[]
      return saved && stored.some(profile => profile.id === saved) ? saved : (stored[0]?.id || '')
    } catch { return '' }
  })
  const [message, setMessage] = useState('配置文件仅保存在本机应用存储中')
  const [draftName, setDraftName] = useState('')
  const [subscriptionUrl, setSubscriptionUrl] = useState('')
  const [subscriptionBusy, setSubscriptionBusy] = useState(false)

  useEffect(() => {
    localStorage.setItem('clash-party-mobile-profiles', JSON.stringify(profiles))
  }, [profiles])

  useEffect(() => {
    localStorage.setItem('clash-party-mobile-selected-profile', selected)
  }, [selected])

  async function importFile(file?: File) {
    if (!file) return
    if (!/\.(ya?ml|txt)$/i.test(file.name)) {
      setMessage('文件格式不支持，请选择 .yaml、.yml 或 .txt 文件')
      return
    }
    try {
      const content = await file.text()
      const profile: StoredProfile = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        content,
        updatedAt: new Date().toLocaleString()
      }
      setProfiles(current => [profile, ...current])
      setSelected(profile.id)
      const validation = validateYamlSyntax(content)
      setMessage(validation.valid
        ? `已导入 ${file.name}。${validation.message}`
        : `已导入 ${file.name}，但 YAML 检查未通过：${validation.message}`)
    } catch {
      setMessage('读取文件失败，请重试')
    }
  }

  async function downloadSubscription(url: string): Promise<{ content: string; finalUrl: string }> {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('订阅地址必须使用 HTTP 或 HTTPS')
    }
    const platform = await invoke<RuntimeInfo>('plugin:clash-core|get_runtime_info')
      .then(info => info.platform)
      .catch(() => 'browser')
    let text = ''
    let finalUrl = parsed.toString()
    if (platform === 'android' || platform === 'ios') {
      const native = await invoke<{ content: string; finalUrl: string }>(
        'plugin:clash-core|fetch_subscription',
        { url: parsed.toString() }
      )
      text = native.content
      finalUrl = native.finalUrl || finalUrl
    } else {
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 25000)
      try {
        const response = await fetch(parsed.toString(), {
          method: 'GET', redirect: 'follow', signal: controller.signal,
          headers: { Accept: 'text/yaml, text/plain, application/yaml, */*' }
        })
        if (!response.ok) throw new Error(`订阅服务器返回 HTTP ${response.status}`)
        text = await response.text()
        finalUrl = response.url || finalUrl
      } finally {
        window.clearTimeout(timeout)
      }
    }
    if (!text.trim()) throw new Error('订阅服务器返回了空内容')
    if (text.length > 5 * 1024 * 1024) throw new Error('订阅配置超过 5 MB，已停止导入')
    let content = text.replace(/^\uFEFF/, '').trim()
    let validation = validateYamlSyntax(content)
    if (!validation.valid) {
      try {
        const normalized = content.replace(/\s/g, '')
        const binary = atob(normalized)
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
        const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '').trim()
        const decodedValidation = validateYamlSyntax(decoded)
        if (decodedValidation.valid) { content = decoded; validation = decodedValidation }
      } catch { /* retain original content and validation error */ }
    }
    if (!validation.valid) throw new Error(`下载成功，但内容不是有效的 Clash YAML：${validation.message}`)
    return { content, finalUrl }
  }

  async function importSubscription() {
    const url = subscriptionUrl.trim()
    if (!url) { setMessage('请先粘贴订阅 URL'); return }
    try { new URL(url) } catch { setMessage('订阅地址格式不正确'); return }
    setSubscriptionBusy(true)
    setMessage('正在下载并校验订阅配置…')
    try {
      const result = await downloadSubscription(url)
      const profile: StoredProfile = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: new URL(result.finalUrl).hostname + ' 订阅.yaml',
        content: result.content,
        sourceUrl: url,
        updatedAt: new Date().toLocaleString()
      }
      setProfiles(current => [profile, ...current])
      setSelected(profile.id)
      setSubscriptionUrl('')
      setMessage(`订阅已导入：${profile.name}（${(result.content.length / 1024).toFixed(1)} KB）。来源地址已保存，可随时更新。`)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      setMessage(reason.includes('Failed to fetch')
        ? '订阅下载失败：服务器可能禁止跨域请求（CORS），或当前网络无法访问。'
        : reason.includes('aborted') ? '订阅下载超时（25 秒），请检查网络或订阅服务器。'
        : `订阅导入失败：${reason}`)
    } finally {
      setSubscriptionBusy(false)
    }
  }

  async function updateSubscription() {
    if (!active?.sourceUrl) return
    setSubscriptionBusy(true)
    setMessage('正在从已保存的订阅地址获取最新配置…')
    try {
      const result = await downloadSubscription(active.sourceUrl)
      const updatedAt = new Date().toLocaleString()
      setProfiles(current => current.map(profile => profile.id === active.id
        ? { ...profile, content: result.content, name: new URL(result.finalUrl).hostname + ' 订阅.yaml', updatedAt }
        : profile
      ))
      setMessage(`订阅更新成功：${active.name}，已替换为最新配置（${(result.content.length / 1024).toFixed(1)} KB）。`)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      setMessage(`订阅更新失败：${reason}`)
    } finally {
      setSubscriptionBusy(false)
    }
  }

  function createBlank() {
    const name = draftName.trim() || `新配置 ${profiles.length + 1}.yaml`
    const profile: StoredProfile = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      content: 'mixed-port: 7890\nmode: rule\nlog-level: info\n',
      updatedAt: new Date().toLocaleString()
    }
    setProfiles(current => [profile, ...current])
    setSelected(profile.id)
    setDraftName('')
    setMessage('已创建本地配置草稿；尚未通过 Mihomo 校验')
  }

  const active = profiles.find(profile => profile.id === selected)
  function updateContent(content: string) {
    setProfiles(current => current.map(profile =>
      profile.id === selected ? { ...profile, content, updatedAt: new Date().toLocaleString() } : profile
    ))
  }
  async function checkActiveYaml() {
    if (!active) return
    const syntax = validateYamlSyntax(active.content)
    if (!syntax.valid) {
      setMessage(`YAML 语法检查未通过：${syntax.message}`)
      return
    }
    setMessage('基础 YAML 检查通过，正在请求 Mihomo 进行配置校验…')
    try {
      const result = await invoke<{ valid: boolean; message: string }>(
        'plugin:clash-core|validate_config',
        { config: active.content }
      )
      setMessage(result.valid ? result.message : `Mihomo 配置校验失败：${result.message}`)
    } catch {
      setMessage(`基础 YAML 检查通过（${syntax.message}）；当前平台未提供 Mihomo 原生语义校验`)
    }
  }

  function exportActive() {
    if (!active) return
    const blob = new Blob([active.content], { type: 'text/yaml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = active.name.endsWith('.yaml') || active.name.endsWith('.yml') ? active.name : `${active.name}.yaml`
    anchor.click()
    URL.revokeObjectURL(url)
    setMessage('已导出当前配置文件')
  }

  return (
    <div className="content-stack">
      <section className="panel">
        <div className="panel-heading">
          <div><h2>本地配置</h2><p>导入、编辑和导出 YAML 配置</p></div>
          <span className="coming-soon">{profiles.length} 个文件</span>
        </div>
        <div className="subscription-import">
          <label htmlFor="subscription-url">订阅链接</label>
          <input id="subscription-url" type="url" inputMode="url" autoComplete="url" placeholder="https://example.com/subscribe?token=…" value={subscriptionUrl} onChange={event => setSubscriptionUrl(event.target.value)} disabled={subscriptionBusy} />
          <button className="primary-button" onClick={() => void importSubscription()} disabled={subscriptionBusy || !subscriptionUrl.trim()}>{subscriptionBusy ? '正在下载订阅…' : '从 URL 导入订阅'}</button>
          <p className="muted-text">支持返回 Clash / Mihomo YAML 的 HTTP(S) 订阅链接及 Base64 编码 YAML。若服务端禁止跨域请求，需由原生网络层代理下载。</p>
        </div>
        <div className="quick-grid">
          <label className="quick-action">
            <span className="quick-icon">＋</span><span>导入配置文件</span>
            <input aria-label="导入 YAML 配置" type="file" accept=".yaml,.yml,.txt,text/plain" style={{display:'none'}} onChange={event => { void importFile(event.target.files?.[0]); event.currentTarget.value = '' }} />
          </label>
          <button className="quick-action" onClick={createBlank}><span className="quick-icon">▤</span><span>新建空白配置</span><span className="quick-arrow">›</span></button>
        </div>
        {profiles.length === 0 ? (
          <div className="empty-panel"><div className="empty-symbol">▤</div><h2>还没有配置文件</h2><p>导入现有 YAML 文件，或创建一个本地草稿。</p></div>
        ) : (
          <div className="profile-list">
            {profiles.map(profile => (
              <button key={profile.id} className={selected === profile.id ? 'nav-item active' : 'nav-item'} onClick={() => setSelected(profile.id)}>
                <span className="nav-icon">▤</span><span>{profile.name}</span><span className="quick-arrow">›</span>
              </button>
            ))}
          </div>
        )}
      </section>
      {active && (
        <section className="panel">
          <div className="panel-heading"><div><h2>{active.name}</h2><p>最后修改：{active.updatedAt}{active.sourceUrl ? ' · 自动更新来源已保存' : ''}</p></div>{active.sourceUrl && <button className="primary-button" onClick={() => void updateSubscription()} disabled={subscriptionBusy}>{subscriptionBusy ? '正在更新…' : '更新订阅'}</button>}</div>
          <textarea aria-label="配置文件内容" value={active.content} onChange={event => updateContent(event.target.value)} spellCheck={false} style={{width:'100%',minHeight:280,resize:'vertical',fontFamily:'ui-monospace,monospace',fontSize:13,lineHeight:1.5,padding:14,borderRadius:12,border:'1px solid var(--border, #303642)',background:'var(--surface, #171b23)',color:'inherit'}} />
          <div className="quick-grid">
            <button className="quick-action" onClick={checkActiveYaml}>检查 YAML 语法</button>
            <button className="primary-button" onClick={exportActive}>导出 YAML</button>
            <button className="quick-action" onClick={() => { setProfiles(current => current.filter(profile => profile.id !== selected)); setSelected(''); setMessage('已删除本地配置') }}>删除配置</button>
          </div>
        </section>
      )}
      <section className="notice"><strong>校验说明</strong><p>{message}。Android 端会调用内置 Mihomo 对配置文件进行语义校验；浏览器预览和当前未接入原生内核的平台仅执行基础 YAML 检查。</p></section>
    </div>
  )
}

function ProxyPreviewPage() {
  const [running, setRunning] = useState(false)
  const [groups, setGroups] = useState<Record<string, any>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('启动 Mihomo VPN 后，这里会显示真实代理组和节点')
  const [delays, setDelays] = useState<Record<string, number>>({})

  async function coreAction(method: string, data = ''): Promise<any> {
    const response = await invoke<{ raw: string }>('plugin:clash-core|invoke_action', { method, data })
    if (!response.raw) throw new Error('Mihomo 没有返回结果')
    const envelope = JSON.parse(response.raw) as { code?: number; data?: any; Code?: number; Data?: any }
    const code = envelope.code ?? envelope.Code
    const resultData = envelope.data ?? envelope.Data
    if (code !== 0) throw new Error(String(resultData ?? 'Mihomo action failed'))
    return resultData
  }

  async function refresh() {
    setBusy(true)
    try {
      const status = await invoke<{ running: boolean }>('plugin:clash-core|get_vpn_status')
      setRunning(status.running)
      if (!status.running) {
        setGroups({})
        setMessage('请先在「概览」页面启动代理服务，再加载真实代理组')
        return
      }
      const raw = await coreAction('getProxies')
      const result = typeof raw === 'string' ? JSON.parse(raw) : raw
      setGroups(result?.proxies ?? {})
      setMessage('已从 Mihomo 内核读取代理组')
    } catch (error) {
      setMessage(String(error))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { void refresh() }, [])

  async function selectProxy(groupName: string, proxyName: string) {
    try {
      await coreAction('changeProxy', JSON.stringify({ 'group-name': groupName, 'proxy-name': proxyName }))
      setMessage(`已切换「${groupName}」到「${proxyName}」`)
      await refresh()
    } catch (error) {
      setMessage(String(error))
    }
  }

  async function testProxy(proxyName: string) {
    setDelays(current => ({ ...current, [proxyName]: -2 }))
    try {
      const value = await coreAction('testDelay', JSON.stringify({
        'proxy-name': proxyName,
        'test-url': 'https://www.gstatic.com/generate_204',
        timeout: 5000
      }))
      setDelays(current => ({ ...current, [proxyName]: Number(value) }))
    } catch {
      setDelays(current => ({ ...current, [proxyName]: -1 }))
    }
  }

  const entries = Object.entries(groups)
  const proxyGroups = entries.filter(([, value]) => Array.isArray(value?.all) && value.all.length > 0)
  return (
    <div className="content-stack">
      <section className="panel">
        <div className="panel-heading">
          <div><h2>实时代理组</h2><p>数据来自 Mihomo 内核，不是 YAML 离线预览</p></div>
          <span className="coming-soon">{running ? '内核运行中' : '未连接'}</span>
        </div>
        <button className="primary-button" onClick={() => void refresh()} disabled={busy}>{busy ? '读取中…' : '刷新代理组'}</button>
        <p className="muted-text" style={{marginTop:12}}>{message}</p>
      </section>
      {running && proxyGroups.length === 0 && <section className="empty-panel"><div className="empty-symbol">⇄</div><h2>没有可显示的代理组</h2><p>请确认当前配置已成功加载，并且包含 proxy-groups。</p></section>}
      {proxyGroups.map(([groupName, group]) => (
        <section className="panel" key={groupName}>
          <div className="panel-heading">
            <div><h2>{groupName}</h2><p>{group.type ?? '代理组'} · 当前选择：{group.now ?? '未选择'}</p></div>
            <span className="coming-soon">{group.all.length} 个成员</span>
          </div>
          <div className="profile-list">
            {group.all.map((name: string) => {
              const selected = group.now === name
              const delay = delays[name]
              return (
                <div key={name} style={{display:'flex',alignItems:'center',gap:8,padding:'10px 0',borderBottom:'1px solid var(--border, #303642)'}}>
                  <button className={selected ? 'nav-item active' : 'nav-item'} style={{flex:1,minWidth:0}} onClick={() => void selectProxy(groupName, name)}>
                    <span className="nav-icon">{selected ? '●' : '○'}</span><span>{name}</span>
                  </button>
                  <span className="stat-label" style={{whiteSpace:'nowrap',minWidth:48,textAlign:'right'}}>{delay === undefined ? '—' : delay === -2 ? '测试中' : delay < 0 ? '超时' : `${delay} ms`}</span>
                  <button className="quick-action" style={{padding:'8px 10px'}} onClick={() => void testProxy(name)}>测速</button>
                </div>
              )
            })}
          </div>
        </section>
      ))}
      <section className="notice"><strong>测速说明</strong><p>当前使用 HTTPS 204 探测地址，测试结果受网络和节点策略影响。代理组切换与测速需要 Android Mihomo 内核已成功加载配置并运行。</p></section>
    </div>
  )
}

function ConnectionsPage() {
  const [running, setRunning] = useState(false)
  const [connections, setConnections] = useState<LiveConnection[]>([])
  const [message, setMessage] = useState('正在连接 Mihomo 内核…')
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setBusy(true)
    try {
      const status = await invoke<{ running: boolean }>('plugin:clash-core|get_vpn_status')
      setRunning(status.running)
      if (!status.running) {
        setConnections([])
        setMessage('请先在「概览」页面启动 Android 代理服务')
        return
      }
      const result = decodeActionData(await invokeCoreAction('getConnections'))
      const list = Array.isArray(result) ? result : (result?.connections ?? result?.items ?? [])
      setConnections(Array.isArray(list) ? list : [])
      setMessage(`已读取 ${Array.isArray(list) ? list.length : 0} 条活动连接`)
    } catch (error) {
      setMessage(String(error))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => { void refresh() }, 2500)
    return () => window.clearInterval(timer)
  }, [])

  async function closeConnection(id: string) {
    try {
      await invokeCoreAction('closeConnection', id)
      await refresh()
    } catch (error) { setMessage(String(error)) }
  }

  async function closeAll() {
    try {
      await invokeCoreAction('closeAllConnections')
      await refresh()
    } catch (error) { setMessage(String(error)) }
  }

  return (
    <div className="content-stack">
      <section className="panel">
        <div className="panel-heading">
          <div><h2>活动连接</h2><p>实时读取 Mihomo 连接跟踪器</p></div>
          <span className="coming-soon">{running ? `${connections.length} 条连接` : '未连接'}</span>
        </div>
        <div className="quick-grid">
          <button className="primary-button" onClick={() => void refresh()} disabled={busy}>{busy ? '刷新中…' : '刷新连接'}</button>
          <button className="quick-action" onClick={() => void closeAll()} disabled={!running || connections.length === 0}>关闭全部连接</button>
        </div>
        <p className="muted-text" style={{marginTop:12}}>{message}</p>
      </section>
      {running && connections.length === 0 && <section className="empty-panel"><div className="empty-symbol">⌁</div><h2>暂无活动连接</h2><p>打开网页或应用产生网络请求后，这里会显示连接信息。</p></section>}
      {connections.map((connection, index) => {
        const meta = connection.metadata ?? {}
        const destination = meta.host || [meta.destinationIP, meta.destinationPort].filter(Boolean).join(':') || '未知目标'
        return (
          <section className="panel" key={connection.id || `${destination}-${index}`}>
            <div className="panel-heading">
              <div><h2>{destination}</h2><p>{meta.network ?? '网络'} · {meta.type ?? '连接'} · {meta.process || meta.processPath || '未知进程'}</p></div>
              <button className="quick-action" onClick={() => void closeConnection(connection.id)} disabled={!connection.id}>关闭</button>
            </div>
            <div className="stats-grid">
              <StatCard label="上传" value={formatBytes(connection.upload ?? 0)} unit="累计" />
              <StatCard label="下载" value={formatBytes(connection.download ?? 0)} unit="累计" />
            </div>
            <p className="muted-text">规则：{connection.rule || '—'} {connection.rulePayload ? `· ${connection.rulePayload}` : ''}</p>
            <p className="muted-text">链路：{connection.chains?.join(' → ') || '—'}</p>
            <p className="muted-text">来源：{[meta.sourceIP, meta.sourcePort].filter(Boolean).join(':') || '—'}</p>
          </section>
        )
      })}
    </div>
  )
}

function LogsPage() {
  const [content, setContent] = useState('')
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('日志会在 Android Mihomo 成功初始化后写入')

  async function refresh() {
    setBusy(true)
    try {
      const result = await invoke<{ available: boolean; content: string; path: string }>('plugin:clash-core|get_logs')
      setAvailable(result.available)
      setContent(result.content || '')
      setMessage(result.available ? '已读取 Android 本地 Mihomo 日志（最多显示最近 600 行）' : '日志文件尚未生成；请在 Android 端启动代理服务')
    } catch (error) {
      setMessage(`读取日志失败：${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => { void refresh() }, 2500)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="content-stack">
      <section className="panel">
        <div className="panel-heading">
          <div><h2>内核运行日志</h2><p>读取 Mihomo 写入应用私有目录的日志文件</p></div>
          <span className="coming-soon">{available ? '日志文件就绪' : '等待日志'}</span>
        </div>
        <button className="primary-button" onClick={() => void refresh()} disabled={busy}>{busy ? '读取中…' : '立即刷新'}</button>
        <p className="muted-text" style={{marginTop:12}}>{message}</p>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>日志内容</h2><p>自动刷新间隔：2.5 秒</p></div></div>
        <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',overflowY:'auto',maxHeight:520,minHeight:220,margin:0,padding:14,borderRadius:12,background:'var(--surface, #171b23)',border:'1px solid var(--border, #303642)',fontFamily:'ui-monospace, SFMono-Regular, monospace',fontSize:12,lineHeight:1.55,color:'inherit'}}>{content || '暂无日志内容'}</pre>
      </section>
      <section className="notice"><strong>说明</strong><p>当前读取 Android 应用私有目录中的真实日志文件。浏览器预览和 iOS 版本暂不支持此原生日志接口。</p></section>
    </div>
  )
}

function EmptyPage({ title, description }: { title: string; description: string }) {
  return (
    <section className="empty-panel">
      <div className="empty-symbol">⌁</div>
      <h2>{title}</h2>
      <p>{description}</p>
      <span className="coming-soon">功能开发中</span>
    </section>
  )
}

export default App
