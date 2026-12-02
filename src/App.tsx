import { useState } from 'react'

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
        <div className="engine-state"><span className="state-dot" /> 内核未连接</div>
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

          {page === 'overview' && <Overview onNavigate={setPage} />}
          {page === 'proxies' && <EmptyPage title="代理节点" description="连接 Mihomo 内核后，这里会显示代理节点和代理组。" />}
          {page === 'profiles' && <EmptyPage title="配置管理" description="配置导入、订阅更新和 YAML 校验将在此实现。" />}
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

function Overview({ onNavigate }: { onNavigate: (page: Page) => void }) {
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
        <p>当前为第一版界面骨架，尚未连接 Mihomo 内核，也不会创建 VPN 隧道或转发设备流量。</p>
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
