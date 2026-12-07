import { NavLink, Outlet } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { healthCheck } from '../api'

const NAV = [
  { to: '/dashboard', icon: '⬛', label: 'Dashboard' },
  { to: '/submit', icon: '＋', label: 'Submit PR' },
  { to: '/status', icon: '⬡', label: 'Merge Gate Status' },
  { to: '/docs', icon: '📄', label: 'Generated Docs' },
  { to: '/context', icon: '📦', label: 'Repo Context' },
  { to: '/policy', icon: '⚙', label: 'Policy & Settings' },
]

export default function Layout() {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    healthCheck().then(setHealth).catch(() => setHealth({ status: 'offline' }))
  }, [])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <aside style={{
        width: 220,
        flexShrink: 0,
        background: 'var(--surface)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Logo */}
        <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 28, height: 28,
              background: 'var(--accent)',
              borderRadius: 6,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 700, color: '#fff'
            }}>CG</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1 }}>CodeGuardian</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>Quality Gate v1.0</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '8px 8px', overflowY: 'auto' }}>
          {NAV.map(n => (
            <NavLink
              key={n.to}
              to={n.to}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 10px',
                borderRadius: 6,
                marginBottom: 2,
                fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                color: isActive ? 'var(--text)' : 'var(--text-muted)',
                background: isActive ? 'var(--surface-2)' : 'transparent',
                transition: 'all 0.15s',
              })}
            >
              <span style={{ fontSize: 14, width: 18, textAlign: 'center' }}>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>

        {/* Status Footer */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{
              width: 7, height: 7, borderRadius: '50%',
              background: health?.status === 'ok' ? 'var(--pass)' : 'var(--fail)',
              boxShadow: health?.status === 'ok' ? '0 0 6px var(--pass)' : '0 0 6px var(--fail)'
            }} />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {health?.status === 'ok' ? 'API Online' : 'API Offline'}
            </span>
          </div>
          {health?.ai_provider && (
            <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4, lineHeight: 1.3 }}>
              {health.ai_provider.includes('Heuristic') ? '⚡ Heuristic Engine' : `🤖 ${health.ai_provider}`}
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Topbar */}
        <div style={{
          height: 52,
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 24px',
          gap: 12,
          flexShrink: 0,
          background: 'var(--surface)',
        }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            IEEE Research PoC — AI-Driven Quality Governance System for Large-Scale Software Repositories
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 30, height: 30,
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 12, color: '#fff'
            }}>U</div>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Dev User</span>
          </div>
        </div>

        {/* Page Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
