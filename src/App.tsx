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
          {page === 'connections' && <EmptyPage title="活动连接" description="内核连接跟踪接口尚未接入。" />}
          {page === 'logs' && <EmptyPage title="运行日志" description="内核日志与诊断信息尚未接入。" />}
          {page === 'settings' && <EmptyPage title="应用设置" description="DNS、规则、网络和外观设置将在此实现。" />}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="主导航">
        {navigation.slice(0, 5).map((item) => (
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

  async function toggleVpn() {
    if (vpnBusy) return
    setVpnBusy(true)
    try {
      if (vpnRunning) {
        await invoke('plugin:clash-core|stopVpn')
        setVpnRunning(false)
        setVpnMessage('已提交停止请求')
      } else {
        const profiles = JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[]
        const profile = profiles[0]
        if (!profile?.content?.trim()) {
          setVpnMessage('请先在「配置」页面导入或创建 YAML 配置')
          return
        }
        const permission = await invoke<{ granted: boolean }>('plugin:clash-core|requestVpnPermission')
        if (!permission.granted) {
          setVpnMessage('未获得系统 VPN 授权')
          return
        }
        await invoke('plugin:clash-core|startVpn', { config: profile.content })
        setVpnRunning(true)
        setVpnMessage('启动请求已提交；正在初始化 Mihomo 和 TUN')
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
          <span className="pill"><span className="state-dot" /> {vpnRunning ? "已提交启动请求" : "尚未启动"}</span>
          <span className="muted-text">Mihomo Core</span>
        </div>
        <div className="hero-title">{vpnRunning ? '代理服务启动请求已提交' : '代理服务未运行'}</div>
        <p>{vpnMessage}。Android 端将请求系统 VPN 授权，并使用当前配置启动 Mihomo。</p>
        {runtimeInfo?.platform === 'android'
          ? <button className="primary-button" onClick={() => void toggleVpn()} disabled={vpnBusy}>{vpnBusy ? '请稍候…' : vpnRunning ? '停止代理服务' : '启动代理服务'}</button>
          : <button className="primary-button" disabled>Android 原生 VPN 接口</button>}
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
        <StatCard label="上传速度" value="—" unit="暂无数据" />
        <StatCard label="下载速度" value="—" unit="暂无数据" />
        <StatCard label="上传流量" value="—" unit="等待内核" />
        <StatCard label="下载流量" value="—" unit="等待内核" />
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
        <p>Android 已接入 Mihomo 与 VpnService 启动流程，但当前 CI 尚未通过 Kotlin 编译，且未进行真机流量验证；iOS Packet Tunnel Extension 仍未接入。</p>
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


type StoredProfile = { id: string; name: string; content: string; updatedAt: string }

function ProfileManager() {
  const [profiles, setProfiles] = useState<StoredProfile[]>(() => {
    try { return JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[] }
    catch { return [] }
  })
  const [selected, setSelected] = useState<string>('')
  const [message, setMessage] = useState('配置文件仅保存在本机应用存储中')
  const [draftName, setDraftName] = useState('')

  useEffect(() => {
    localStorage.setItem('clash-party-mobile-profiles', JSON.stringify(profiles))
  }, [profiles])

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
  function checkActiveYaml() {
    if (!active) return
    const validation = validateYamlSyntax(active.content)
    setMessage(validation.valid
      ? validation.message
      : `YAML 检查未通过：${validation.message}`)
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
          <div className="panel-heading"><div><h2>{active.name}</h2><p>最后修改：{active.updatedAt}</p></div></div>
          <textarea aria-label="配置文件内容" value={active.content} onChange={event => updateContent(event.target.value)} spellCheck={false} style={{width:'100%',minHeight:280,resize:'vertical',fontFamily:'ui-monospace,monospace',fontSize:13,lineHeight:1.5,padding:14,borderRadius:12,border:'1px solid var(--border, #303642)',background:'var(--surface, #171b23)',color:'inherit'}} />
          <div className="quick-grid">
            <button className="quick-action" onClick={checkActiveYaml}>检查 YAML 语法</button>
            <button className="primary-button" onClick={exportActive}>导出 YAML</button>
            <button className="quick-action" onClick={() => { setProfiles(current => current.filter(profile => profile.id !== selected)); setSelected(''); setMessage('已删除本地配置') }}>删除配置</button>
          </div>
        </section>
      )}
      <section className="notice"><strong>当前能力边界</strong><p>{message}。尚未连接 Mihomo 内核，因此配置不能启动代理、更新订阅或执行真实 YAML 语义校验。</p></section>
    </div>
  )
}

function ProxyPreviewPage() {
  const [profiles, setProfiles] = useState<StoredProfile[]>([])
  const [selected, setSelected] = useState('')
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('clash-party-mobile-profiles') || '[]') as StoredProfile[]
      setProfiles(Array.isArray(saved) ? saved : [])
      setSelected(current => current || saved[0]?.id || '')
    } catch { setProfiles([]) }
  }, [])
  const active = profiles.find(profile => profile.id === selected)
  const preview = active ? readProxyConfigPreview(active.content) : null
  return (
    <div className="content-stack">
      <section className="panel">
        <div className="panel-heading"><div><h2>配置代理预览</h2><p>从本地 YAML 提取代理节点与代理组</p></div><span className="coming-soon">离线预览</span></div>
        {profiles.length === 0 ? <div className="empty-panel"><div className="empty-symbol">⇄</div><h2>尚无可预览的配置</h2><p>先到「配置」页面导入一个 YAML 文件。</p></div> : <>
          <label className="stat-label" htmlFor="proxy-preview-profile">选择配置文件</label>
          <select id="proxy-preview-profile" value={selected} onChange={event => setSelected(event.target.value)} style={{width:'100%',marginTop:8,padding:12,borderRadius:10,background:'var(--surface, #171b23)',color:'inherit',border:'1px solid var(--border, #303642)'}}>
            {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </>}
      </section>
      {active && preview && (preview.error ? <section className="notice"><strong>无法解析配置</strong><p>{preview.error}</p></section> : <>
        <section className="stats-grid"><StatCard label="代理节点" value={String(preview.proxies.length)} unit="配置中定义" /><StatCard label="代理组" value={String(preview.groups.length)} unit="配置中定义" /></section>
        {preview.warnings.length > 0 && <section className="notice"><strong>配置引用提醒</strong>{preview.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
        <section className="panel"><div className="panel-heading"><div><h2>代理组</h2><p>组内引用的节点名称</p></div></div>
          {preview.groups.length === 0 ? <p className="muted-text">此配置没有 proxy-groups。</p> : preview.groups.map(group => <div key={group.name} style={{padding:'12px 0',borderBottom:'1px solid var(--border, #303642)'}}><div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center'}}><strong>{group.name}</strong><span className="coming-soon">{group.type}</span></div><p className="muted-text">{group.proxies.length ? group.proxies.join(' · ') : '未列出成员'}</p></div>)}
        </section>
        <section className="panel"><div className="panel-heading"><div><h2>代理节点</h2><p>名称、协议类型和服务器地址</p></div></div>
          {preview.proxies.length === 0 ? <p className="muted-text">此配置没有 proxies。</p> : preview.proxies.map(proxy => <div key={proxy.name} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'12px 0',borderBottom:'1px solid var(--border, #303642)'}}><div style={{minWidth:0}}><strong>{proxy.name}</strong><p className="muted-text">{proxy.server ? proxy.server + (proxy.port ? ':' + proxy.port : '') : '服务器信息未提供'}</p></div><span className="coming-soon">{proxy.type}</span></div>)}
        </section>
      </>)}
      <section className="notice"><strong>功能说明</strong><p>这是本地配置解析预览，不代表节点可用或已连接。延迟测试、节点选择和实时状态需要接入 Mihomo 内核后才能启用。</p></section>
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
