import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { healthCheck } from '../api'
import Icon from './icons'
import { useTheme, usePersistentFlag } from '../theme'

const NAV = [
  { section: 'Overview' },
  { to: '/dashboard', icon: 'dashboard', label: 'Dashboard' },
  { to: '/status', icon: 'shield', label: 'Merge Gate Status' },
  { section: 'Workflow' },
  { to: '/submit', icon: 'pullRequest', label: 'Submit PR' },
  { to: '/docs', icon: 'fileText', label: 'Generated Docs' },
  { to: '/context', icon: 'database', label: 'Repo Context' },
  { section: 'Configure' },
  { to: '/policy', icon: 'sliders', label: 'Policy & Settings' },
]

function pageName(pathname) {
  if (pathname.startsWith('/status/')) return 'PR Evaluation'
  return NAV.find(n => n.to && pathname.startsWith(n.to))?.label ?? 'CodeGuardian'
}

export default function Layout() {
  const [health, setHealth] = useState(null)
  const [collapsed, setCollapsed] = usePersistentFlag('cg-sidebar-collapsed', false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { theme, toggle } = useTheme()
  const { pathname } = useLocation()

  useEffect(() => {
    const check = () => healthCheck().then(setHealth).catch(() => setHealth({ status: 'offline' }))
    check()
    const id = setInterval(check, 15000)
    return () => clearInterval(id)
  }, [])

  // Close the mobile drawer on navigation and on Escape.
  useEffect(() => { setMobileOpen(false) }, [pathname])
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = e => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const online = health?.status === 'ok'
  const provider = health?.ai_provider
  const heuristic = provider?.includes('Heuristic')

  return (
    <div className="app-shell">
      <div className={`sidebar-backdrop${mobileOpen ? ' show' : ''}`} onClick={() => setMobileOpen(false)} />

      <aside className={`sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark"><Icon name="shield" size={18} strokeWidth={2.4} /></div>
          <div className="brand-text">
            <div className="brand-name">CodeGuardian</div>
            <div className="brand-sub">AI Quality Gate · v1.0</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map((n, i) => n.section ? (
            <div key={`s${i}`} className="nav-section">{n.section}</div>
          ) : (
            <NavLink
              key={n.to}
              to={n.to}
              title={collapsed ? n.label : undefined}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Icon name={n.icon} size={18} />
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-foot-text">IEEE Research PoC — AI-Driven Quality Governance for Large-Scale Repositories</div>
          <button
            className="collapse-btn"
            onClick={() => setCollapsed(c => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={16} />
            <span className="nav-label">Collapse</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Icon name="menu" size={18} />
          </button>
          <div>
            <div className="topbar-crumb">CodeGuardian / {pageName(pathname)}</div>
            <div className="topbar-title">{pageName(pathname)}</div>
          </div>

          <div className="topbar-right">
            {provider && (
              <span className={`chip ${heuristic ? 'chip-warn' : 'chip-accent'} hide-sm`} title={provider}>
                <Icon name={heuristic ? 'zap' : 'sparkles'} size={13} />
                {heuristic ? 'Heuristic Engine' : provider}
              </span>
            )}
            <span className="status-pill" title="Backend API health (checked every 15s)">
              <span className={`status-dot${health === null ? '' : online ? ' ok' : ' down'}`} />
              <span className="hide-sm">{health === null ? 'Connecting…' : online ? 'API Online' : 'API Offline'}</span>
            </span>
            <button
              className="icon-btn"
              onClick={toggle}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <div className="avatar" title="Developer">DV</div>
          </div>
        </header>

        <div className="content">
          <div className="content-inner fade-in" key={pathname}>
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
