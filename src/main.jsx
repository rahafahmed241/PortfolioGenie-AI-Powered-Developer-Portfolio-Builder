import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { loadSiteTemplates } from './lib/siteTemplates'

class ErrorBoundary extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error('[app] crashed:', error) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div
        style={{
          minHeight: '100dvh', padding: 24, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          fontFamily: "system-ui, -apple-system, 'Noto Sans Arabic', sans-serif", background: '#fafafa', color: '#18181b',
        }}
      >
        <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700 }}>Something went wrong</h2>
        <button
          onClick={() => window.location.reload()}
          style={{ marginTop: 16, padding: '10px 24px', fontSize: 14, fontWeight: 600, borderRadius: 10, border: 'none', background: '#18181b', color: '#fff', cursor: 'pointer' }}
        >
          Reload
        </button>
        <details style={{ marginTop: 24, maxWidth: 480, width: '100%', fontSize: 12, color: '#71717a' }}>
          <summary style={{ cursor: 'pointer' }}>Details</summary>
          <pre dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', textAlign: 'left', fontSize: 12, background: '#f4f4f5', padding: 12, borderRadius: 8, marginTop: 8 }}>
            {String(this.state.error && this.state.error.message)}
          </pre>
        </details>
      </div>
    )
  }
}

function mount() {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  )
}

// The owner's template choices (hidden / featured / custom) are applied before the
// first render, so every page shows the same template list from the start.
// A shared portfolio link (#/p/...) shows no templates, so it never waits.
if (window.location.hash.startsWith('#/p/')) {
  loadSiteTemplates().catch(() => {})
  mount()
} else {
  loadSiteTemplates().catch(() => {}).finally(mount)
}
