import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { validateYamlSyntax } from './lib/yaml'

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
          {page === 'proxies' && <EmptyPage title="代理节点" description="连接 Mihomo 内核后，这里会显示代理节点和代理组。" />}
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
  return (
    <div className="content-stack">
      <section className="hero-card">
        <div className="hero-topline">
          <span className="pill"><span className="state-dot" /> 尚未启动</span>
          <span className="muted-text">Mihomo Core</span>
        </div>
        <div className="hero-title">代理服务未运行</div>
        <p>完成内核和系统 VPN 接入后，即可在此启动代理服务。</p>
        <button className="primary-button" disabled>内核接入后可启动</button>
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
        <p>原生诊断桥接已建立；Mihomo 运行时配置、Android VpnService 和 iOS Packet Tunnel 尚未接入，因此目前仍不会创建 VPN 隧道或转发设备流量。</p>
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
