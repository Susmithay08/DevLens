import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Github, Search, Star, GitFork, Loader2, AlertCircle,
  Copy, Check, Trash2, ChevronRight, ExternalLink,
  Code2, Layers, TrendingUp, BookOpen, Zap, Award,
  ArrowUpRight, Settings, X, Eye, EyeOff, RefreshCw
} from 'lucide-react'
import { useStore } from '../store'
import { formatDistanceToNow } from 'date-fns'

// ── Constants ─────────────────────────────────────────────────────────────────
const ACCENT_COLORS = [
  '#7B9E87','#9B8EC4','#D4956A','#6A9FC0','#C47B8E','#C4A85A'
]
const LANG_COLORS = {
  JavaScript:'#F7DF1E', TypeScript:'#3178C6', Python:'#3776AB',
  Rust:'#CE422B', Go:'#00ADD8', Java:'#ED8B00', 'C++':'#00599C',
  C:'#A8B9CC', Ruby:'#CC342D', Swift:'#FA7343', Kotlin:'#7F52FF',
  Dart:'#0175C2', HTML:'#E34F26', CSS:'#1572B6', Shell:'#89E051',
  Vue:'#4FC08D', React:'#61DAFB', PHP:'#777BB4', Scala:'#DC322F',
}
const GRADE_STYLE = {
  A: { bg:'rgba(123,158,135,0.15)', color:'#5A8A6A', border:'rgba(123,158,135,0.3)' },
  B: { bg:'rgba(106,159,192,0.15)', color:'#4A7FA0', border:'rgba(106,159,192,0.3)' },
  C: { bg:'rgba(196,168,90,0.15)',  color:'#A07840', border:'rgba(196,168,90,0.3)'  },
  D: { bg:'rgba(212,149,106,0.15)', color:'#A06040', border:'rgba(212,149,106,0.3)' },
  F: { bg:'rgba(196,123,142,0.15)', color:'#A04060', border:'rgba(196,123,142,0.3)' },
}
const STATUS_LABEL = {
  pending:'Setting up…', fetching:'Fetching repos…',
  analyzing:'Scoring & AI analysis…', ready:'Ready', error:'Error',
}

// ── Small components ───────────────────────────────────────────────────────────
function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button className={`copy-btn${copied?' copied':''}`}
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(()=>setCopied(false),2000) }}>
      {copied ? <><Check size={10}/> Copied</> : <><Copy size={10}/> Copy</>}
    </button>
  )
}

function ScoreRing({ score, size=64, stroke=6 }) {
  const r = (size-stroke*2)/2
  const circ = 2*Math.PI*r
  const dash = circ - (score/100)*circ
  const color = score>=80?'#7B9E87':score>=60?'#6A9FC0':score>=40?'#C4A85A':'#C47B8E'
  return (
    <div style={{ position:'relative', width:size, height:size, flexShrink:0 }}>
      <svg width={size} height={size} style={{ transform:'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none"
          stroke="rgba(60,50,40,0.08)" strokeWidth={stroke}/>
        <motion.circle cx={size/2} cy={size/2} r={r} fill="none"
          stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ}
          animate={{ strokeDashoffset: dash }}
          transition={{ duration:1, delay:0.2, ease:'easeOut' }}/>
      </svg>
      <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center',
        justifyContent:'center', flexDirection:'column' }}>
        <span style={{ fontSize:size>56?16:12, fontWeight:800, fontFamily:'var(--font-display)',
          color, lineHeight:1 }}>{score}</span>
      </div>
    </div>
  )
}

function GradeBadge({ grade }) {
  const s = GRADE_STYLE[grade] || GRADE_STYLE.F
  return (
    <span className="grade-badge"
      style={{ background:s.bg, color:s.color, border:`1px solid ${s.border}` }}>
      {grade}
    </span>
  )
}

function LangDot({ lang, size=10 }) {
  return <span style={{ width:size, height:size, borderRadius:'50%', flexShrink:0,
    background: LANG_COLORS[lang] || '#C8C2B8', display:'inline-block' }}/>
}

// ── Floating nav ──────────────────────────────────────────────────────────────
function FloatNav({ onSettings, settingsOpen }) {
  const { active, setActive, analyses, deleteAnalysis } = useStore()
  const [open, setOpen] = useState(false)

  return (
    <nav className="float-nav">
      {/* Logo */}
      <div style={{ display:'flex', alignItems:'center', gap:8, flexShrink:0 }}>
        <div style={{ width:30, height:30, borderRadius:10, background:'var(--text)',
          display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Code2 size={14} style={{ color:'var(--bg)' }}/>
        </div>
        <span style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:15,
          letterSpacing:'-0.02em' }}>DevLens</span>
      </div>

      {/* History pills */}
      <div style={{ flex:1, display:'flex', gap:6, overflow:'hidden' }}>
        {analyses.slice(0,4).map(a => (
          <button key={a.id} onClick={() => setActive(a)}
            style={{ display:'flex', alignItems:'center', gap:6, padding:'5px 12px',
              borderRadius:100, fontSize:12, fontWeight:600, transition:'all 0.15s', flexShrink:0,
              background: active?.id===a.id ? 'rgba(44,42,39,0.1)' : 'transparent',
              color: active?.id===a.id ? 'var(--text)' : 'var(--text3)',
              border:`1px solid ${active?.id===a.id ? 'rgba(44,42,39,0.15)' : 'transparent'}` }}>
            {a.github_username}
            {a.status !== 'ready' && (
              <Loader2 size={10} style={{ animation:'spin 1s linear infinite' }}/>
            )}
          </button>
        ))}
      </div>

      <button onClick={onSettings} className="btn-glass"
        style={{ display:'flex', alignItems:'center', gap:5, flexShrink:0 }}>
        <Settings size={12}/>
        {settingsOpen ? 'Close' : 'Settings'}
      </button>
    </nav>
  )
}

// ── Settings drawer ────────────────────────────────────────────────────────────
function SettingsDrawer({ onClose }) {
  const { groqApiKey, githubPat, setGroqApiKey, setGithubPat } = useStore()
  const [gk, setGk] = useState(groqApiKey)
  const [pk, setPk] = useState(githubPat)
  const [showGk, setShowGk] = useState(false)
  const [showPk, setShowPk] = useState(false)

  const save = () => { setGroqApiKey(gk); setGithubPat(pk); onClose() }

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ position:'fixed', inset:0, zIndex:500, display:'flex', alignItems:'center',
        justifyContent:'center', background:'rgba(240,237,232,0.6)', backdropFilter:'blur(8px)' }}>
      <motion.div initial={{ scale:0.94, y:10 }} animate={{ scale:1, y:0 }}
        className="glass-card" style={{ width:440, padding:32 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24 }}>
          <h3 style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:18 }}>Settings</h3>
          <button onClick={onClose} style={{ color:'var(--text3)' }}><X size={18}/></button>
        </div>

        <div style={{ marginBottom:20 }}>
          <label style={{ fontSize:12, fontWeight:700, color:'var(--text2)', display:'block', marginBottom:8,
            fontFamily:'var(--font-display)', letterSpacing:'0.04em', textTransform:'uppercase' }}>
            Groq API Key <span style={{ color:'var(--rose)', fontWeight:500 }}>required</span>
          </label>
          <div style={{ position:'relative' }}>
            <input className="input" type={showGk?'text':'password'} placeholder="gsk_…"
              value={gk} onChange={e=>setGk(e.target.value)} style={{ paddingRight:44 }}/>
            <button onClick={()=>setShowGk(v=>!v)}
              style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'var(--text3)' }}>
              {showGk?<EyeOff size={14}/>:<Eye size={14}/>}
            </button>
          </div>
          <p style={{ fontSize:11, color:'var(--text3)', marginTop:6 }}>
            Free at <a href="https://console.groq.com" target="_blank" style={{ color:'var(--sage)' }}>console.groq.com</a> — needed for AI bio + recommendations
          </p>
        </div>

        <div style={{ marginBottom:28 }}>
          <label style={{ fontSize:12, fontWeight:700, color:'var(--text2)', display:'block', marginBottom:8,
            fontFamily:'var(--font-display)', letterSpacing:'0.04em', textTransform:'uppercase' }}>
            GitHub PAT <span style={{ color:'var(--text3)', fontWeight:400 }}>optional</span>
          </label>
          <div style={{ position:'relative' }}>
            <input className="input" type={showPk?'text':'password'} placeholder="ghp_…"
              value={pk} onChange={e=>setPk(e.target.value)} style={{ paddingRight:44 }}/>
            <button onClick={()=>setShowPk(v=>!v)}
              style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'var(--text3)' }}>
              {showPk?<EyeOff size={14}/>:<Eye size={14}/>}
            </button>
          </div>
          <p style={{ fontSize:11, color:'var(--text3)', marginTop:6 }}>
            For private repos + higher rate limits. github.com → Settings → Developer → Tokens
          </p>
        </div>

        <button onClick={save} className="btn-primary" style={{ width:'100%' }}>Save Settings</button>
      </motion.div>
    </motion.div>
  )
}

// ── Search hero ───────────────────────────────────────────────────────────────
function SearchHero() {
  const { analyze, submitting, error } = useStore()
  const [username, setUsername] = useState('')

  const submit = async () => {
    if (!username.trim()) return
    try { await analyze(username.trim()) } catch {}
  }

  return (
    <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}
      style={{ minHeight:'100vh', display:'flex', flexDirection:'column',
        alignItems:'center', justifyContent:'center', padding:'100px 24px 48px' }}>

      {/* Decorative blobs */}
      <div className="blob" style={{ width:400, height:400, top:'-5%', left:'-5%',
        background:'radial-gradient(circle, rgba(123,158,135,0.4), transparent 70%)' }}/>
      <div className="blob" style={{ width:350, height:350, bottom:'10%', right:'-5%',
        background:'radial-gradient(circle, rgba(155,142,196,0.35), transparent 70%)',
        animationDelay:'7s' }}/>
      <div className="blob" style={{ width:300, height:300, bottom:'20%', left:'15%',
        background:'radial-gradient(circle, rgba(212,149,106,0.3), transparent 70%)',
        animationDelay:'14s' }}/>

      {/* Hero text */}
      <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.1 }}
        style={{ textAlign:'center', marginBottom:48, maxWidth:580 }}>
        <p style={{ fontFamily:'var(--font-display)', fontSize:12, fontWeight:700, letterSpacing:'0.12em',
          textTransform:'uppercase', color:'var(--sage)', marginBottom:16 }}>
          GitHub Portfolio Analyzer
        </p>
        <h1 style={{ fontFamily:'var(--font-display)', fontSize:56, fontWeight:800,
          letterSpacing:'-0.04em', lineHeight:1.05, marginBottom:16, color:'var(--text)' }}>
          Make your GitHub<br/>
          <span style={{ background:'linear-gradient(135deg, var(--sage), var(--lavender))',
            WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
            actually shine.
          </span>
        </h1>
        <p style={{ fontSize:16, color:'var(--text2)', lineHeight:1.7 }}>
          Enter any GitHub username → get repo quality scores, language breakdown,
          commit consistency, and an AI-written portfolio bio.
        </p>
      </motion.div>

      {/* Search card */}
      <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.2 }}
        className="glass-card" style={{ padding:10, width:'100%', maxWidth:520 }}>
        <div style={{ display:'flex', gap:8 }}>
          <div style={{ position:'relative', flex:1 }}>
            <Github size={16} style={{ position:'absolute', left:14, top:'50%',
              transform:'translateY(-50%)', color:'var(--text3)', pointerEvents:'none' }}/>
            <input className="input" value={username} onChange={e=>setUsername(e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&submit()}
              placeholder="Enter GitHub username…"
              style={{ paddingLeft:42, border:'none', background:'rgba(255,255,255,0.5)',
                boxShadow:'none', borderRadius:10 }}/>
          </div>
          <button onClick={submit} disabled={submitting||!username.trim()} className="btn-primary"
            style={{ flexShrink:0, display:'flex', alignItems:'center', gap:7,
              padding:'11px 24px', borderRadius:10 }}>
            {submitting
              ? <><Loader2 size={14} style={{ animation:'spin 0.8s linear infinite' }}/> Analyzing…</>
              : <><Search size={14}/> Analyze</>}
          </button>
        </div>
        {error && (
          <div style={{ margin:'8px 4px 0', padding:'8px 12px', borderRadius:10,
            background:'rgba(196,123,142,0.08)', border:'1px solid rgba(196,123,142,0.2)',
            display:'flex', gap:6, alignItems:'center' }}>
            <AlertCircle size={12} style={{ color:'var(--rose)', flexShrink:0 }}/>
            <p style={{ fontSize:12, color:'var(--rose)' }}>{error}</p>
          </div>
        )}
      </motion.div>

      {/* Feature chips */}
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.4 }}
        style={{ display:'flex', gap:8, marginTop:28, flexWrap:'wrap', justifyContent:'center' }}>
        {[
          { icon:'📊', label:'Quality scores' },
          { icon:'🧠', label:'AI portfolio bio' },
          { icon:'🏆', label:'Top repo picks' },
          { icon:'📈', label:'Commit trends' },
          { icon:'🔬', label:'Language breakdown' },
        ].map(({ icon, label }) => (
          <span key={label} className="tag-pill" style={{ padding:'6px 14px', fontSize:12 }}>
            {icon} {label}
          </span>
        ))}
      </motion.div>
    </motion.div>
  )
}

// ── Processing screen ─────────────────────────────────────────────────────────
function ProcessingScreen({ analysis }) {
  const steps = ['fetching','analyzing','ready']
  const currentStep = steps.indexOf(analysis.status)

  return (
    <div style={{ minHeight:'80vh', display:'flex', flexDirection:'column',
      alignItems:'center', justifyContent:'center', padding:'100px 24px' }}>
      <motion.div initial={{ scale:0.9, opacity:0 }} animate={{ scale:1, opacity:1 }}
        className="glass-card" style={{ padding:40, maxWidth:420, width:'100%', textAlign:'center' }}>
        <div style={{ width:64, height:64, borderRadius:20, background:'rgba(123,158,135,0.12)',
          border:'1px solid rgba(123,158,135,0.25)', display:'flex', alignItems:'center',
          justifyContent:'center', margin:'0 auto 20px' }}>
          <Loader2 size={28} style={{ color:'var(--sage)', animation:'spin 1s linear infinite' }}/>
        </div>
        <h3 style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:20, marginBottom:6 }}>
          Analyzing @{analysis.github_username}
        </h3>
        <p style={{ color:'var(--text3)', fontSize:13, marginBottom:28 }}>
          {STATUS_LABEL[analysis.status]}
        </p>

        {/* Step dots */}
        <div style={{ display:'flex', alignItems:'center', gap:6, justifyContent:'center' }}>
          {['Fetching', 'Scoring', 'AI Analysis'].map((step, i) => {
            const done = currentStep > i
            const active = currentStep === i
            return (
              <div key={step} style={{ display:'flex', alignItems:'center', gap:6 }}>
                <div style={{ display:'flex', alignItems:'center', gap:5 }}>
                  <div style={{ width:8, height:8, borderRadius:'50%', transition:'all 0.3s',
                    background: done ? 'var(--sage)' : active ? 'var(--lavender)' : 'var(--text4)',
                    animation: active ? 'pulse 1.2s infinite' : 'none' }}/>
                  <span style={{ fontSize:11, color: done||active ? 'var(--text2)' : 'var(--text4)' }}>
                    {step}
                  </span>
                </div>
                {i < 2 && <ChevronRight size={10} style={{ color:'var(--text4)' }}/>}
              </div>
            )
          })}
        </div>
      </motion.div>
    </div>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function Dashboard({ analysis }) {
  const [tab, setTab] = useState('overview')
  const { deleteAnalysis } = useStore()

  const repos = analysis.repo_scores || []
  const langs = analysis.languages || {}
  const commits = analysis.commit_stats || {}
  const topRepos = analysis.top_repos || []
  const techData = analysis.tech_stack || {}
  const tech = techData.tech_stack || {}
  const strengths = techData.strengths || []
  const suggestions = techData.suggestions || []

  const avgScore = repos.length
    ? Math.round(repos.reduce((s,r)=>s+r.total,0)/repos.length)
    : 0

  const TABS = [
    { id:'overview', icon:Zap, label:'Overview' },
    { id:'repos', icon:Code2, label:'Repos' },
    { id:'languages', icon:Layers, label:'Languages' },
    { id:'bio', icon:BookOpen, label:'Portfolio Bio' },
  ]

  return (
    <div style={{ minHeight:'100vh', padding:'100px 24px 60px', maxWidth:1100, margin:'0 auto' }}>

      {/* Profile header */}
      <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}
        className="glass-card" style={{ padding:'28px 32px', marginBottom:24, display:'flex',
          alignItems:'center', gap:24 }}>
        {analysis.avatar_url && (
          <img src={analysis.avatar_url} alt="avatar"
            style={{ width:72, height:72, borderRadius:20, border:'3px solid rgba(255,255,255,0.8)',
              boxShadow:'0 4px 16px rgba(60,50,40,0.12)', flexShrink:0 }}/>
        )}
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'baseline', gap:12, marginBottom:4, flexWrap:'wrap' }}>
            <h2 style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:26,
              letterSpacing:'-0.02em' }}>
              {analysis.name || analysis.github_username}
            </h2>
            <a href={`https://github.com/${analysis.github_username}`} target="_blank"
              style={{ fontSize:13, color:'var(--text3)', display:'flex', alignItems:'center', gap:3,
                textDecoration:'none' }}>
              @{analysis.github_username} <ExternalLink size={11}/>
            </a>
          </div>
          {analysis.gh_bio && (
            <p style={{ fontSize:14, color:'var(--text2)', marginBottom:8 }}>{analysis.gh_bio}</p>
          )}
          <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
            {[
              { label:'Repos', value: analysis.total_repos },
              { label:'Stars', value: analysis.total_stars },
              { label:'Followers', value: analysis.followers },
              { label:'Avg Score', value: `${avgScore}/100` },
              { label:'Consistency', value: commits.consistency_score ? `${commits.consistency_score}%` : '—' },
            ].map(({ label, value }) => (
              <div key={label} style={{ display:'flex', alignItems:'center', gap:5 }}>
                <span style={{ fontSize:14, fontWeight:800, fontFamily:'var(--font-display)' }}>{value}</span>
                <span style={{ fontSize:12, color:'var(--text3)' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <ScoreRing score={avgScore} size={72}/>
          <button onClick={() => deleteAnalysis(analysis.id)} className="btn-glass"
            style={{ padding:'8px', borderRadius:10 }}>
            <Trash2 size={14} style={{ color:'var(--rose)' }}/>
          </button>
        </div>
      </motion.div>

      {/* Tab strip */}
      <div style={{ display:'flex', gap:4, marginBottom:20 }}>
        {TABS.map(({ id, icon:Icon, label }) => (
          <button key={id} onClick={() => setTab(id)}
            style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 20px',
              borderRadius:100, fontSize:13, fontWeight:600, transition:'all 0.15s',
              background: tab===id ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.3)',
              color: tab===id ? 'var(--text)' : 'var(--text3)',
              border:`1px solid ${tab===id ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)'}`,
              backdropFilter:'blur(10px)',
              boxShadow: tab===id ? '0 2px 12px rgba(60,50,40,0.08)' : 'none' }}>
            <Icon size={13}/>{label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">

        {/* ── Overview ── */}
        {tab === 'overview' && (
          <motion.div key="ov" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16, marginBottom:16 }}>

              {/* Top repos */}
              <div className="glass-card" style={{ padding:22, gridColumn:'1/3' }}>
                <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:14,
                  marginBottom:14, display:'flex', alignItems:'center', gap:7 }}>
                  <Award size={14} style={{ color:'var(--peach)' }}/> Top Repos to Highlight
                </p>
                {topRepos.length === 0
                  ? <p style={{ fontSize:13, color:'var(--text3)' }}>No recommendations yet</p>
                  : topRepos.map((tr, i) => (
                    <div key={i} style={{ padding:'12px 14px', borderRadius:12, marginBottom:8,
                      background:'rgba(255,255,255,0.4)', border:'1px solid rgba(255,255,255,0.6)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                        <span style={{ width:20, height:20, borderRadius:6, display:'flex', alignItems:'center',
                          justifyContent:'center', fontSize:10, fontWeight:800, fontFamily:'var(--font-display)',
                          background:'rgba(44,42,39,0.08)', color:'var(--text2)' }}>{i+1}</span>
                        <span style={{ fontWeight:700, fontSize:13 }}>{tr.name}</span>
                        <span style={{ marginLeft:'auto', fontSize:11, color:'var(--text3)', fontStyle:'italic' }}>
                          {tr.highlight}
                        </span>
                      </div>
                      <p style={{ fontSize:12, color:'var(--text2)', paddingLeft:28 }}>{tr.reason}</p>
                    </div>
                  ))}
              </div>

              {/* Strengths & suggestions */}
              <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                <div className="glass-card" style={{ padding:20, flex:1 }}>
                  <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:13,
                    marginBottom:12, color:'var(--sage)' }}>💪 Strengths</p>
                  {strengths.map((s, i) => (
                    <div key={i} style={{ display:'flex', gap:8, marginBottom:8, alignItems:'flex-start' }}>
                      <div style={{ width:4, height:4, borderRadius:'50%', background:'var(--sage)',
                        flexShrink:0, marginTop:6 }}/>
                      <p style={{ fontSize:12, color:'var(--text2)', lineHeight:1.6 }}>{s}</p>
                    </div>
                  ))}
                </div>
                <div className="glass-card" style={{ padding:20, flex:1 }}>
                  <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:13,
                    marginBottom:12, color:'var(--lavender)' }}>💡 Improve</p>
                  {suggestions.map((s, i) => (
                    <div key={i} style={{ display:'flex', gap:8, marginBottom:8, alignItems:'flex-start' }}>
                      <div style={{ width:4, height:4, borderRadius:'50%', background:'var(--lavender)',
                        flexShrink:0, marginTop:6 }}/>
                      <p style={{ fontSize:12, color:'var(--text2)', lineHeight:1.6 }}>{s}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Tech stack */}
            {(tech.primary?.length||tech.secondary?.length||tech.emerging?.length) > 0 && (
              <div className="glass-card" style={{ padding:22 }}>
                <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:14, marginBottom:14 }}>
                  🔬 Tech Stack Fingerprint
                </p>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
                  {[
                    { label:'Primary', items:tech.primary||[], color:'var(--sage)' },
                    { label:'Secondary', items:tech.secondary||[], color:'var(--sky)' },
                    { label:'Emerging', items:tech.emerging||[], color:'var(--lavender)' },
                  ].map(({ label, items, color }) => (
                    <div key={label}>
                      <p style={{ fontSize:11, fontWeight:700, color, marginBottom:8,
                        textTransform:'uppercase', letterSpacing:'0.08em', fontFamily:'var(--font-display)' }}>
                        {label}
                      </p>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
                        {items.map(item => (
                          <span key={item} className="tag-pill"
                            style={{ background:`${color}12`, borderColor:`${color}25`, color:'var(--text2)' }}>
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ── Repos ── */}
        {tab === 'repos' && (
          <motion.div key="repos" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {repos.sort((a,b)=>b.total-a.total).map((repo, i) => (
                <motion.div key={repo.name} initial={{ opacity:0, y:6 }}
                  animate={{ opacity:1, y:0 }} transition={{ delay:i*0.03 }}
                  className="glass-card" style={{ padding:'18px 22px' }}>
                  <div style={{ display:'flex', alignItems:'flex-start', gap:16 }}>
                    <ScoreRing score={repo.total} size={52} stroke={5}/>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:5, flexWrap:'wrap' }}>
                        <a href={repo.url} target="_blank"
                          style={{ fontWeight:800, fontSize:15, fontFamily:'var(--font-display)',
                            color:'var(--text)', textDecoration:'none', display:'flex', alignItems:'center', gap:4 }}>
                          {repo.name} <ArrowUpRight size={12} style={{ color:'var(--text3)' }}/>
                        </a>
                        <GradeBadge grade={repo.grade}/>
                        {repo.language && (
                          <span style={{ display:'flex', alignItems:'center', gap:4 }}>
                            <LangDot lang={repo.language}/>
                            <span style={{ fontSize:12, color:'var(--text3)' }}>{repo.language}</span>
                          </span>
                        )}
                        <span style={{ display:'flex', alignItems:'center', gap:3,
                          fontSize:12, color:'var(--text3)' }}>
                          <Star size={11}/>{repo.stars}
                        </span>
                      </div>
                      {repo.description && (
                        <p style={{ fontSize:13, color:'var(--text2)', marginBottom:8 }}>{repo.description}</p>
                      )}
                      {/* Score breakdown */}
                      <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:6 }}>
                        {Object.entries(repo.scores||{}).map(([key, val]) => {
                          const max = {readme:25,documentation:15,activity:20,community:15,structure:15,output:10}[key]||10
                          const pct = Math.round(val/max*100)
                          return (
                            <div key={key}>
                              <p style={{ fontSize:9, color:'var(--text3)', marginBottom:4,
                                textTransform:'uppercase', letterSpacing:'0.06em', fontFamily:'var(--font-display)' }}>
                                {key}
                              </p>
                              <div className="prog-bar">
                                <motion.div className="prog-fill"
                                  initial={{ width:0 }} animate={{ width:`${pct}%` }}
                                  transition={{ delay:0.1+i*0.02, duration:0.7, ease:'easeOut' }}
                                  style={{ background: pct>=70?'var(--sage)':pct>=40?'var(--sky)':'var(--peach)' }}/>
                              </div>
                              <p style={{ fontSize:9, color:'var(--text3)', marginTop:3, fontFamily:'var(--font-mono)' }}>
                                {val}/{max}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                      {repo.topics?.length > 0 && (
                        <div style={{ display:'flex', gap:4, marginTop:8, flexWrap:'wrap' }}>
                          {repo.topics.slice(0,5).map(t => (
                            <span key={t} className="tag-pill" style={{ fontSize:10 }}>{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── Languages ── */}
        {tab === 'languages' && (
          <motion.div key="langs" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              <div className="glass-card" style={{ padding:28 }}>
                <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:16,
                  marginBottom:24 }}>Language Breakdown</p>
                {Object.entries(langs).slice(0,10).map(([lang, data], i) => (
                  <div key={lang} style={{ marginBottom:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                      <span style={{ display:'flex', alignItems:'center', gap:7, fontSize:13, fontWeight:600 }}>
                        <LangDot lang={lang} size={12}/>{lang}
                      </span>
                      <span style={{ fontSize:12, color:'var(--text3)', fontFamily:'var(--font-mono)' }}>
                        {data.pct}%
                      </span>
                    </div>
                    <div className="prog-bar" style={{ height:8 }}>
                      <motion.div className="prog-fill"
                        initial={{ width:0 }} animate={{ width:`${data.pct}%` }}
                        transition={{ delay:0.1+i*0.06, duration:0.7, ease:'easeOut' }}
                        style={{ background: LANG_COLORS[lang] || 'var(--sage)' }}/>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                <div className="glass-card" style={{ padding:28 }}>
                  <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:16, marginBottom:16 }}>
                    Commit Activity
                  </p>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                    {[
                      { label:'Recent commits', value:commits.total_recent_commits||0 },
                      { label:'Active days', value:commits.active_days||0 },
                      { label:'Consistency', value:`${commits.consistency_score||0}%` },
                      { label:'Busiest day', value:commits.busiest_day||'—' },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ padding:'14px', borderRadius:12,
                        background:'rgba(255,255,255,0.4)', border:'1px solid rgba(255,255,255,0.6)' }}>
                        <p style={{ fontSize:20, fontWeight:800, fontFamily:'var(--font-display)',
                          color:'var(--text)', marginBottom:3 }}>{value}</p>
                        <p style={{ fontSize:11, color:'var(--text3)' }}>{label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Language donut visual */}
                <div className="glass-card" style={{ padding:28, flex:1 }}>
                  <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:13,
                    marginBottom:16, color:'var(--text2)' }}>Top 5 at a glance</p>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                    {Object.entries(langs).slice(0,5).map(([lang, data]) => (
                      <div key={lang} style={{ padding:'10px 16px', borderRadius:100,
                        background: (LANG_COLORS[lang]||'#C8C2B8')+'18',
                        border:`1px solid ${(LANG_COLORS[lang]||'#C8C2B8')}30`,
                        display:'flex', alignItems:'center', gap:6 }}>
                        <LangDot lang={lang}/>
                        <span style={{ fontSize:13, fontWeight:700 }}>{lang}</span>
                        <span style={{ fontSize:12, color:'var(--text3)', fontFamily:'var(--font-mono)' }}>
                          {data.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Portfolio Bio ── */}
        {tab === 'bio' && (
          <motion.div key="bio" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <div className="glass-card" style={{ padding:36 }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
                <p style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:18 }}>
                  AI-Written Portfolio Bio
                </p>
                {analysis.portfolio_bio && <CopyBtn text={analysis.portfolio_bio}/>}
              </div>
              {analysis.portfolio_bio ? (
                <div style={{ padding:'24px', borderRadius:16, background:'rgba(255,255,255,0.4)',
                  border:'1px solid rgba(255,255,255,0.7)', marginBottom:20 }}>
                  <p style={{ fontSize:16, lineHeight:1.9, color:'var(--text)', fontWeight:500 }}>
                    {analysis.portfolio_bio}
                  </p>
                </div>
              ) : (
                <div style={{ textAlign:'center', padding:'40px', color:'var(--text3)' }}>
                  <BookOpen size={28} style={{ margin:'0 auto 10px', opacity:0.3 }}/>
                  <p>No bio generated — add a Groq API key in settings</p>
                </div>
              )}
              <p style={{ fontSize:12, color:'var(--text3)', fontStyle:'italic' }}>
                💡 Use this as your GitHub bio, LinkedIn summary, or portfolio about section. Edit to taste.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  const { active, analyses, fetchAnalyses, setActive } = useStore()
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => { fetchAnalyses() }, [])
  useEffect(() => {
    if (!active && analyses.length > 0) setActive(analyses[0])
  }, [analyses.length])

  const isProcessing = active && ['pending','fetching','analyzing'].includes(active.status)
  const isReady = active?.status === 'ready'

  return (
    <>
      {/* Floating nav — only show if there's something to navigate */}
      {(analyses.length > 0 || active) && (
        <FloatNav onSettings={() => setSettingsOpen(s=>!s)} settingsOpen={settingsOpen}/>
      )}

      <AnimatePresence>
        {settingsOpen && <SettingsDrawer onClose={() => setSettingsOpen(false)}/>}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!active ? (
          <motion.div key="hero" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <SearchHero/>
          </motion.div>
        ) : active.status === 'error' ? (
          <motion.div key="error" initial={{ opacity:0 }} animate={{ opacity:1 }}
            style={{ minHeight:'100vh', display:'flex', alignItems:'center',
              justifyContent:'center', padding:'100px 24px' }}>
            <div className="glass-card" style={{ padding:40, maxWidth:420, textAlign:'center' }}>
              <AlertCircle size={32} style={{ color:'var(--rose)', margin:'0 auto 12px' }}/>
              <h3 style={{ fontFamily:'var(--font-display)', fontWeight:800, marginBottom:8 }}>Analysis Failed</h3>
              <p style={{ fontSize:13, color:'var(--text3)', marginBottom:20 }}>{active.error_msg}</p>
              <button onClick={() => setActive(null)} className="btn-primary">Try Again</button>
            </div>
          </motion.div>
        ) : isProcessing ? (
          <motion.div key="processing" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <ProcessingScreen analysis={active}/>
          </motion.div>
        ) : isReady ? (
          <motion.div key={active.id} initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            <Dashboard analysis={active}/>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
