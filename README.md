# DevLens — GitHub Portfolio Analyzer

Enter any GitHub username → repo quality scores, language breakdown, commit consistency, AI portfolio bio, and top repo recommendations.


![Preview](1.png)
![Preview](2.png)
![Preview](3.png)
![Preview](4.png)
![Preview](5.png)
![Preview](6.png)

---
FRONTEND_URL = https://devlens-0mvp.onrender.com

## Features
- Per-repo quality scoring across 6 dimensions: README, docs, activity, community, structure, output
- Language breakdown with percentage stats across all repos
- Commit activity + consistency score
- AI picks top 3-5 repos to highlight with reasoning
- AI-written portfolio bio (first-person, sounds human)
- Tech stack fingerprint: primary / secondary / emerging
- Light glassmorphism UI — matte pastels, floating nav, Syne + Cabinet Grotesk fonts
- Public repos by default, GitHub PAT optional for private repos + higher rate limits

## Run

### Backend
```bash
cd backend
py -3.12 -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Add GROQ_API_KEY for AI bio + recommendations
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Git — First Push
```bash
cd devlens
git init
git add .
git commit -m "day 26: DevLens - GitHub portfolio analyzer, glassmorphism UI"
git branch -M main
git remote add origin https://github.com/Susmithay08/DevLens.git
git push -u origin main
```

## Deploy on Render

### Backend — Web Service
| Setting | Value |
|---------|-------|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Instance Type | Free tier works |

**Environment Variables:**
```
GROQ_API_KEY = your_key
FRONTEND_URL = https://your-frontend.onrender.com
```

### Frontend — Static Site
| Setting | Value |
|---------|-------|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

**Environment Variables:**
```
VITE_API_URL = https://your-backend.onrender.com
```

## Stack
FastAPI · GitHub REST API · Groq LLaMA 3.3 · React · Zustand · Framer Motion · Syne + Cabinet Grotesk
