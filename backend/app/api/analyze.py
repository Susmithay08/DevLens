import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from pydantic import BaseModel

from app.core.database import get_db, Analysis, AsyncSessionLocal
from app.core.config import settings
from app.services.github import fetch_user, fetch_repos, gather_repo_details
from app.services.scorer import score_repo, aggregate_languages, build_commit_stats
from app.services.ai import analyze_profile

router = APIRouter()


# ── Background pipeline ────────────────────────────────────────────────────────
async def _run_analysis(analysis_id: str, username: str,
                         pat: Optional[str], groq_api_key: Optional[str]):
    async with AsyncSessionLocal() as db:
        try:
            a = await db.get(Analysis, analysis_id)
            a.status = "fetching"
            await db.commit()

            # 1. Fetch GitHub data
            user_data = await fetch_user(username, pat)
            repos = await fetch_repos(username, pat)
            langs_map, readme_map, commits_map = await gather_repo_details(username, repos, pat)

            a.name       = user_data.get("name")
            a.avatar_url = user_data.get("avatar_url")
            a.location   = user_data.get("location")
            a.gh_bio     = user_data.get("bio")
            a.followers  = user_data.get("followers")
            a.total_repos = len([r for r in repos if not r.get("fork")])
            a.total_stars = sum(r.get("stargazers_count", 0) for r in repos)
            a.repos_json  = json.dumps([{
                "name": r["name"], "full_name": r["full_name"],
                "description": r.get("description"), "language": r.get("language"),
                "stars": r.get("stargazers_count",0), "fork": r.get("fork",False),
                "pushed_at": r.get("pushed_at"), "url": r.get("html_url"),
            } for r in repos[:30]])
            await db.commit()

            # 2. Score repos
            a.status = "analyzing"
            await db.commit()

            non_fork = [r for r in repos if not r.get("fork")][:20]
            repo_scores = [
                score_repo(r, readme_map.get(r["full_name"]), commits_map.get(r["full_name"], []))
                for r in non_fork
            ]
            languages = aggregate_languages(repos, langs_map)
            commit_stats = build_commit_stats(repos, commits_map)

            a.repo_scores_json  = json.dumps(repo_scores)
            a.languages_json    = json.dumps(languages)
            a.commit_stats_json = json.dumps(commit_stats)
            await db.commit()

            # 3. AI analysis
            ai = await analyze_profile(
                username, user_data, repo_scores,
                languages, commit_stats, groq_api_key or settings.GROQ_API_KEY
            )

            a.portfolio_bio  = ai.get("portfolio_bio", "")
            a.top_repos_json = json.dumps(ai.get("top_repos", []))
            a.tech_stack_json= json.dumps({
                "tech_stack": ai.get("tech_stack", {}),
                "strengths":  ai.get("strengths", []),
                "suggestions":ai.get("suggestions", []),
            })
            a.status      = "ready"
            a.finished_at = datetime.now(timezone.utc)
            await db.commit()

        except Exception as e:
            async with AsyncSessionLocal() as db2:
                a2 = await db2.get(Analysis, analysis_id)
                if a2:
                    a2.status    = "error"
                    a2.error_msg = str(e)[:500]
                    await db2.commit()


# ── Routes ────────────────────────────────────────────────────────────────────
class AnalyzeRequest(BaseModel):
    username: str
    github_pat: Optional[str] = None
    groq_api_key: Optional[str] = None


@router.post("/analyze")
async def start_analysis(req: AnalyzeRequest, background_tasks: BackgroundTasks,
                          db: AsyncSession = Depends(get_db)):
    username = req.username.strip().lstrip("@")
    if not username:
        raise HTTPException(400, "Username required")

    a = Analysis(github_username=username, status="pending")
    db.add(a)
    await db.commit()
    await db.refresh(a)

    background_tasks.add_task(
        _run_analysis, a.id, username,
        req.github_pat, req.groq_api_key
    )
    return _dict(a)


@router.get("/analyses")
async def list_analyses(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Analysis).order_by(desc(Analysis.created_at)).limit(20))
    return [_dict(a) for a in res.scalars().all()]


@router.get("/analyses/{analysis_id}")
async def get_analysis(analysis_id: str, db: AsyncSession = Depends(get_db)):
    a = await db.get(Analysis, analysis_id)
    if not a: raise HTTPException(404)
    return _full_dict(a)


@router.delete("/analyses/{analysis_id}")
async def delete_analysis(analysis_id: str, db: AsyncSession = Depends(get_db)):
    a = await db.get(Analysis, analysis_id)
    if not a: raise HTTPException(404)
    await db.delete(a)
    await db.commit()
    return {"deleted": True}


def _dict(a: Analysis) -> dict:
    return {
        "id": a.id, "github_username": a.github_username,
        "status": a.status, "error_msg": a.error_msg,
        "name": a.name, "avatar_url": a.avatar_url,
        "total_repos": a.total_repos, "total_stars": a.total_stars,
        "created_at": a.created_at,
    }


def _full_dict(a: Analysis) -> dict:
    def _j(s): 
        try: return json.loads(s) if s else None
        except: return None

    return {
        **_dict(a),
        "location": a.location, "gh_bio": a.gh_bio, "followers": a.followers,
        "finished_at": a.finished_at,
        "repo_scores":   _j(a.repo_scores_json),
        "languages":     _j(a.languages_json),
        "commit_stats":  _j(a.commit_stats_json),
        "portfolio_bio": a.portfolio_bio,
        "top_repos":     _j(a.top_repos_json),
        "tech_stack":    _j(a.tech_stack_json),
        "repos":         _j(a.repos_json),
    }
