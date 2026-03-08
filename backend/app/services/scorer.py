"""
Deterministic scoring — no AI needed, based on GitHub metadata signals.
Each repo gets a 0-100 quality score across 6 dimensions.
"""
import base64
import re
from datetime import datetime, timezone
from typing import Optional


def score_repo(repo: dict, readme_content: Optional[str], commits: list[dict]) -> dict:
    """
    Score a repo across 6 dimensions, return dict with scores + breakdown.
    """
    scores = {}

    # 1. README quality (0-25)
    scores["readme"] = _score_readme(readme_content)

    # 2. Description & topics (0-15)
    scores["documentation"] = _score_docs(repo)

    # 3. Activity & recency (0-20)
    scores["activity"] = _score_activity(repo, commits)

    # 4. Community signals (0-15)
    scores["community"] = _score_community(repo)

    # 5. CI / tests / structure (0-15)
    scores["structure"] = _score_structure(repo)

    # 6. Code output (0-10)
    scores["output"] = _score_output(repo)

    total = sum(scores.values())

    return {
        "name": repo["name"],
        "full_name": repo["full_name"],
        "total": min(100, total),
        "grade": _grade(total),
        "scores": scores,
        "description": repo.get("description") or "",
        "language": repo.get("language") or "Unknown",
        "stars": repo.get("stargazers_count", 0),
        "forks": repo.get("forks_count", 0),
        "topics": repo.get("topics", []),
        "url": repo.get("html_url", ""),
        "pushed_at": repo.get("pushed_at", ""),
        "created_at": repo.get("created_at", ""),
        "is_fork": repo.get("fork", False),
        "has_pages": repo.get("has_pages", False),
        "license": repo.get("license", {}).get("spdx_id") if repo.get("license") else None,
        "open_issues": repo.get("open_issues_count", 0),
        "commit_count": len(commits),
    }


def aggregate_languages(repos: list[dict], langs_map: dict) -> dict:
    """Aggregate language bytes across all repos, return percentage breakdown."""
    totals: dict[str, int] = {}
    for repo in repos:
        if repo.get("fork"):
            continue
        langs = langs_map.get(repo["full_name"], {})
        for lang, bytes_ in langs.items():
            totals[lang] = totals.get(lang, 0) + bytes_

    grand_total = sum(totals.values()) or 1
    return {
        lang: {"bytes": b, "pct": round(b / grand_total * 100, 1)}
        for lang, b in sorted(totals.items(), key=lambda x: -x[1])
    }


def build_commit_stats(repos: list[dict], commits_map: dict) -> dict:
    """Build commit activity stats across all repos."""
    all_dates = []
    for full_name, commits in commits_map.items():
        for commit in commits:
            try:
                date_str = commit["commit"]["author"]["date"][:10]
                all_dates.append(date_str)
            except Exception:
                continue

    if not all_dates:
        return {"total_recent_commits": 0, "active_days": 0, "consistency_score": 0}

    from collections import Counter
    day_counts = Counter(all_dates)
    active_days = len(day_counts)
    total = len(all_dates)

    # Consistency: how spread out are commits? (not all in one day)
    if active_days > 0:
        avg_per_day = total / active_days
        consistency = min(100, int(active_days * 2.5))
    else:
        consistency = 0

    return {
        "total_recent_commits": total,
        "active_days": active_days,
        "consistency_score": consistency,
        "busiest_day": max(day_counts.items(), key=lambda x: x[1])[0] if day_counts else None,
        "day_distribution": dict(sorted(day_counts.items())[-30:]),  # last 30 unique days
    }


# ── Dimension scorers ─────────────────────────────────────────────────────────

def _score_readme(readme_content: Optional[str]) -> int:
    if not readme_content:
        return 0
    try:
        decoded = base64.b64decode(readme_content).decode("utf-8", errors="replace")
    except Exception:
        decoded = readme_content

    score = 5   # exists
    words = len(decoded.split())
    if words > 50:   score += 5
    if words > 200:  score += 5
    if words > 500:  score += 3
    # Has badges
    if "![" in decoded or "[![" in decoded: score += 2
    # Has code blocks
    if "```" in decoded: score += 3
    # Has sections
    if decoded.count("##") >= 2: score += 2
    return min(25, score)


def _score_docs(repo: dict) -> int:
    score = 0
    if repo.get("description"): score += 6
    if len(repo.get("description") or "") > 30: score += 2
    if repo.get("topics"): score += 4
    if len(repo.get("topics") or []) >= 3: score += 3
    if repo.get("homepage"): score += 3
    return min(15, score) if not repo.get("fork") else min(8, score)


def _score_activity(repo: dict, commits: list[dict]) -> int:
    score = 0
    pushed = repo.get("pushed_at")
    if pushed:
        try:
            dt = datetime.fromisoformat(pushed.replace("Z", "+00:00"))
            days_ago = (datetime.now(timezone.utc) - dt).days
            if days_ago < 30:   score += 10
            elif days_ago < 90: score += 7
            elif days_ago < 180:score += 4
            elif days_ago < 365:score += 2
        except Exception:
            pass
    # Commit count signal
    if len(commits) >= 20: score += 6
    elif len(commits) >= 10: score += 4
    elif len(commits) >= 3:  score += 2
    return min(20, score)


def _score_community(repo: dict) -> int:
    score = 0
    stars = repo.get("stargazers_count", 0)
    forks = repo.get("forks_count", 0)
    if stars >= 50:  score += 8
    elif stars >= 10:score += 5
    elif stars >= 2: score += 2
    if forks >= 5:   score += 4
    elif forks >= 1: score += 2
    if repo.get("license"): score += 3
    return min(15, score)


def _score_structure(repo: dict) -> int:
    score = 0
    # Proxy signals from topics/description
    desc = (repo.get("description") or "").lower()
    topics = [t.lower() for t in (repo.get("topics") or [])]
    all_text = desc + " " + " ".join(topics)

    test_signals = ["test", "testing", "jest", "pytest", "mocha", "vitest", "spec"]
    ci_signals = ["ci", "github-actions", "workflow", "travis", "circleci", "pipeline"]
    if any(s in all_text for s in test_signals): score += 6
    if any(s in all_text for s in ci_signals):   score += 5
    if repo.get("has_pages"): score += 2
    if repo.get("open_issues_count", 0) > 0: score += 2   # active repo with issues
    return min(15, score)


def _score_output(repo: dict) -> int:
    score = 0
    size = repo.get("size", 0)
    if size > 1000:  score += 4
    elif size > 200: score += 2
    elif size > 50:  score += 1
    if repo.get("has_downloads"): score += 2
    if repo.get("has_pages"):     score += 2
    if repo.get("has_wiki"):      score += 2
    return min(10, score)


def _grade(score: int) -> str:
    if score >= 80: return "A"
    if score >= 65: return "B"
    if score >= 50: return "C"
    if score >= 35: return "D"
    return "F"
