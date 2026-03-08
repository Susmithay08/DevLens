import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const API = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api'

export const useStore = create(
  persist(
    (set, get) => ({
      groqApiKey: '',
      githubPat: '',
      setGroqApiKey: (k) => set({ groqApiKey: k }),
      setGithubPat: (k) => set({ githubPat: k }),

      analyses: [],
      active: null,
      submitting: false,
      error: null,

      fetchAnalyses: async () => {
        try {
          const r = await fetch(`${API}/analyses`)
          const data = await r.json()
          if (Array.isArray(data)) set({ analyses: data })
        } catch {}
      },

      analyze: async (username) => {
        const { groqApiKey, githubPat } = get()
        set({ submitting: true, error: null })
        try {
          const r = await fetch(`${API}/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username,
              github_pat: githubPat || undefined,
              groq_api_key: groqApiKey || undefined,
            }),
          })
          if (!r.ok) {
            const err = await r.json()
            throw new Error(err.detail || 'Failed')
          }
          const data = await r.json()
          set(s => ({ analyses: [data, ...s.analyses], active: data }))
          get().poll(data.id)
          return data
        } catch (e) {
          set({ error: e.message })
          throw e
        } finally {
          set({ submitting: false })
        }
      },

      poll: (id) => {
        const interval = setInterval(async () => {
          try {
            const r = await fetch(`${API}/analyses/${id}`)
            const data = await r.json()
            set(s => ({
              analyses: s.analyses.map(a => a.id === id ? data : a),
              active: s.active?.id === id ? data : s.active,
            }))
            if (data.status === 'ready' || data.status === 'error') clearInterval(interval)
          } catch { clearInterval(interval) }
        }, 2500)
      },

      setActive: async (a) => {
        if (a?.status === 'ready' && !a.repo_scores) {
          const r = await fetch(`${API}/analyses/${a.id}`)
          const full = await r.json()
          set(s => ({
            active: full,
            analyses: s.analyses.map(x => x.id === full.id ? full : x),
          }))
        } else {
          set({ active: a })
        }
      },

      deleteAnalysis: async (id) => {
        await fetch(`${API}/analyses/${id}`, { method: 'DELETE' })
        set(s => ({
          analyses: s.analyses.filter(a => a.id !== id),
          active: s.active?.id === id ? null : s.active,
        }))
      },
    }),
    { name: 'devlens-store', partialState: s => ({ groqApiKey: s.groqApiKey, githubPat: s.githubPat }) }
  )
)
