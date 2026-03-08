import httpx
import json
import re
from app.core.config import settings

AI_PROMPT = """You are a senior engineering recruiter and developer advocate.
Analyze this GitHub profile data and return ONLY valid JSON, no markdown:

{
  "portfolio_bio": "3-4 sentence professional bio written in first person (as if the developer wrote it). Make it specific to their actual tech stack and projects. Sound human, confident, not generic.",
  "top_repos": [
    {
      "name": "repo-name",
      "reason": "1-2 sentences why this repo stands out for a portfolio",
      "highlight": "The single most impressive thing about it"
    }
  ],
  "tech_stack": {
    "primary": ["list of main languages/frameworks they use most"],
    "secondary": ["supporting tools, databases, cloud"],
    "emerging": ["newer or less-used tech in their repos"]
  },
  "strengths": ["3-5 specific developer strengths based on repos"],
  "suggestions": ["2-3 specific actionable improvements to the portfolio"]
}

Rules:
- top_repos: pick 3-5 best repos. Prefer: original (not forks), high stars, good README, recent activity, unique projects.
- portfolio_bio: mention specific technologies, avoid clichés like 'passionate developer'.
- tech_stack: based on actual language data provided, not assumptions.
- strengths/suggestions: be specific and honest, not generic."""


async def analyze_profile(
    username: str,
    user_data: dict,
    repo_scores: list[dict],
    languages: dict,
    commit_stats: dict,
    groq_api_key: str = None,
) -> dict:
    api_key = groq_api_key or settings.GROQ_API_KEY
    if not api_key:
        return {"error": "No API key provided"}

    # Build compact context for AI
    top_repos_summary = [
        {
            "name": r["name"],
            "score": r["total"],
            "grade": r["grade"],
            "stars": r["stars"],
            "language": r["language"],
            "description": r["description"][:100] if r["description"] else None,
            "topics": r["topics"][:5],
            "commit_count": r["commit_count"],
            "is_fork": r["is_fork"],
            "has_live": r["has_pages"],
            "license": r["license"],
        }
        for r in sorted(repo_scores, key=lambda x: -x["total"])[:15]
    ]

    top_langs = [
        f"{lang} ({data['pct']}%)"
        for lang, data in list(languages.items())[:8]
    ]

    context = {
        "username": username,
        "name": user_data.get("name"),
        "gh_bio": user_data.get("bio"),
        "location": user_data.get("location"),
        "followers": user_data.get("followers"),
        "public_repos": user_data.get("public_repos"),
        "account_age_years": _account_age(user_data.get("created_at")),
        "top_languages": top_langs,
        "total_stars": sum(r["stars"] for r in repo_scores),
        "commit_stats": commit_stats,
        "repos": top_repos_summary,
    }

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": settings.GROQ_MODEL,
                    "messages": [
                        {"role": "system", "content": AI_PROMPT},
                        {"role": "user", "content": json.dumps(context)},
                    ],
                    "temperature": 0.5,
                    "max_tokens": 2048,
                    "response_format": {"type": "json_object"},
                },
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"]
            try:
                return json.loads(raw)
            except Exception:
                m = re.search(r'\{.*\}', raw, re.DOTALL)
                return json.loads(m.group()) if m else {"error": "Parse error"}
    except Exception as e:
        return {"error": str(e)}


def _account_age(created_at: str) -> float:
    if not created_at:
        return 0
    try:
        from datetime import datetime, timezone
        dt = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
        return round((datetime.now(timezone.utc) - dt).days / 365, 1)
    except Exception:
        return 0
