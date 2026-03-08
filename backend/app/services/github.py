"""
Fetches data from GitHub REST API:
- User profile
- All repos (paginated)
- Language breakdown per repo
- Recent commit activity
"""
import asyncio
import httpx
from typing import Optional
from app.core.config import settings


def _headers(pat: Optional[str] = None) -> dict:
    h = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if pat:
        h["Authorization"] = f"Bearer {pat}"
    return h


async def fetch_user(username: str, pat: Optional[str] = None) -> dict:
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(f"{settings.GITHUB_API_BASE}/users/{username}", headers=_headers(pat))
        if r.status_code == 404:
            raise ValueError(f"GitHub user '{username}' not found")
        r.raise_for_status()
        return r.json()


async def fetch_repos(username: str, pat: Optional[str] = None) -> list[dict]:
    """Fetch all public repos (paginated, up to 200)."""
    repos = []
    async with httpx.AsyncClient(timeout=20) as client:
        for page in range(1, 5):
            r = await client.get(
                f"{settings.GITHUB_API_BASE}/users/{username}/repos",
                headers=_headers(pat),
                params={"per_page": 50, "page": page, "sort": "pushed", "type": "owner"},
            )
            r.raise_for_status()
            batch = r.json()
            if not batch:
                break
            repos.extend(batch)
    return repos


async def fetch_languages(repo_full_name: str, pat: Optional[str] = None) -> dict:
    """Get language bytes for a single repo."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                f"{settings.GITHUB_API_BASE}/repos/{repo_full_name}/languages",
                headers=_headers(pat),
            )
            r.raise_for_status()
            return r.json()
    except Exception:
        return {}


async def fetch_commits_activity(username: str, repo_full_name: str,
                                  pat: Optional[str] = None) -> list[dict]:
    """Get last 100 commits by user."""
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            r = await client.get(
                f"{settings.GITHUB_API_BASE}/repos/{repo_full_name}/commits",
                headers=_headers(pat),
                params={"author": username, "per_page": 30},
            )
            if r.status_code in (409, 404):   # empty repo or not found
                return []
            r.raise_for_status()
            return r.json()
    except Exception:
        return []


async def fetch_readme(repo_full_name: str, pat: Optional[str] = None) -> Optional[str]:
    """Check if README exists and return its content length."""
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(
                f"{settings.GITHUB_API_BASE}/repos/{repo_full_name}/readme",
                headers=_headers(pat),
            )
            if r.status_code == 404:
                return None
            r.raise_for_status()
            data = r.json()
            return data.get("content", "")
    except Exception:
        return None


async def gather_repo_details(username: str, repos: list[dict],
                               pat: Optional[str] = None) -> tuple[dict, dict]:
    """
    Concurrently fetch languages + README for top repos.
    Returns (languages_map, readme_map) keyed by repo full_name.
    """
    top_repos = [r for r in repos if not r.get("fork")][:20]

    async def _get(repo):
        langs, readme, commits = await asyncio.gather(
            fetch_languages(repo["full_name"], pat),
            fetch_readme(repo["full_name"], pat),
            fetch_commits_activity(username, repo["full_name"], pat),
        )
        return repo["full_name"], langs, readme, commits

    results = await asyncio.gather(*[_get(r) for r in top_repos], return_exceptions=True)

    langs_map, readme_map, commits_map = {}, {}, {}
    for res in results:
        if isinstance(res, Exception):
            continue
        full_name, langs, readme, commits = res
        langs_map[full_name] = langs
        readme_map[full_name] = readme
        commits_map[full_name] = commits

    return langs_map, readme_map, commits_map
