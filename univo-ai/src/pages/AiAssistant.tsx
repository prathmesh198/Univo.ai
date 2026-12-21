import { useState } from 'react'
import Layout from '../components/Layout'
import Icon from '../components/Icon'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'

interface AiMessage {
  role: 'user' | 'assistant'
  text: string
}

const samplePrompts = [
  'Summarize this project',
  'How many files are uploaded?',
  'Explain folder permissions',
  'Help me plan a sprint',
]

/**
 * AI Assistant page connected to the /api/ai/ask stub endpoint.
 * Note: The full LLM / RAG pipeline is reserved for the AI team member.
 */
export default function AiAssistant() {
  const { user } = useAuth()
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [busy, setBusy] = useState(false)

  /** Send a prompt to the backend AI endpoint and append the response. */
  async function sendPrompt(text: string): Promise<void> {
    const clean = text.trim()
    if (!clean) return
    setMessages((prev) => [...prev, { role: 'user', text: clean }])
    setPrompt('')
    setBusy(true)
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ prompt: clean }),
      })
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }])
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'assistant', text: err.message || 'AI endpoint error' }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <Layout>
      <div className="pad">
        <div className="card dark-banner row" style={{ gap: 20, margin: '8px 0 18px', padding: '24px 28px' }}>
          <div className="av" style={{ width: 80, height: 80, borderRadius: 22, background: '#fff', color: '#111', fontSize: 38, filter: 'none' }}>
            ✦
          </div>
          <div>
            <h1 style={{ fontSize: 32 }}>Hello {user?.name?.split(' ')[0] || 'Alex'}!</h1>
            <p className="sub">
              AI Assistant interface ready for RAG / LLM integration (stubbed at <code>/api/ai/ask</code>).
            </p>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
          {samplePrompts.map((c) => (
            <button type="button" className="pill" key={c} onClick={() => sendPrompt(c)}>
              {c}
            </button>
          ))}
        </div>

        <div className="card" style={{ minHeight: 420, display: 'flex', flexDirection: 'column' }}>
          <div className="row sp" style={{ paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
            <div className="row">
              <div className="av lg" style={{ filter: 'none', background: '#111' }}>✦</div>
              <div>
                <b>UNIVO.AI Assistant</b>
                <div style={{ fontSize: 12 }}>
                  <span style={{ color: 'var(--ok)' }}>●</span> Connected to /api/ai/ask
                </div>
              </div>
            </div>
            <span className="pill">AI Module Integration Ready</span>
          </div>

          <div style={{ flex: 1, padding: '18px 4px', display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
            {messages.length === 0 ? (
              <div style={{ margin: 'auto', textAlign: 'center' }}>
                <h2 style={{ fontSize: 20 }}>Ask about your UNIVO.AI workspace</h2>
                <p className="mut" style={{ marginTop: 6 }}>
                  Click a prompt above or type a question below.
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div key={idx} className={`m ${m.role === 'user' ? 'me' : ''}`}>
                  <div>
                    <b>{m.role === 'user' ? user?.name || 'You' : 'UNIVO.AI'}</b>
                    <div style={{ whiteSpace: 'pre-line' }}>{m.text}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            className="compose"
            style={{ margin: 0 }}
            onSubmit={(e) => {
              e.preventDefault()
              sendPrompt(prompt)
            }}
          >
            <div className="in">
              <Icon n="spark" />
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask anything..."
                disabled={busy}
              />
            </div>
            <button className="round" disabled={busy}>
              <Icon n="send" />
            </button>
          </form>
        </div>
      </div>
    </Layout>
  )
}
