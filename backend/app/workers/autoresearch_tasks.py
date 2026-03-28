"""
Weekly ArXiv paper digest.

Every Monday morning we fetch recent adversarial ML papers and broadcast a
summary to all connected clients. This keeps the community informed about new
research without auto-generating or auto-submitting anything.

Humans read the digest, decide what's worth implementing, and open PRs.
"""
import logging
from datetime import datetime, timedelta

from app.workers.celery_app import celery_app
from app.utils.broadcaster import publish_event

logger = logging.getLogger(__name__)

ARXIV_QUERY = (
    "cat:cs.CR+OR+cat:cs.LG"
    "+AND+(adversarial+attack+OR+adversarial+robustness+OR+jailbreak+OR+prompt+injection)"
)
ARXIV_URL = (
    "http://export.arxiv.org/api/query"
    f"?search_query={ARXIV_QUERY}"
    "&sortBy=submittedDate&sortOrder=descending"
    "&max_results=10"
)


def _fetch_recent_papers() -> list[dict]:
    """Fetch last 7 days of adversarial ML papers from ArXiv."""
    import urllib.request
    import xml.etree.ElementTree as ET

    ns = "http://www.w3.org/2005/Atom"
    cutoff = datetime.utcnow() - timedelta(days=7)

    try:
        with urllib.request.urlopen(ARXIV_URL, timeout=15) as resp:
            tree = ET.parse(resp)
    except Exception as exc:
        logger.warning("ArXiv fetch failed: %s", exc)
        return []

    papers = []
    for entry in tree.getroot().findall(f"{{{ns}}}entry"):
        published_str = (entry.findtext(f"{{{ns}}}published") or "")[:10]
        try:
            published = datetime.strptime(published_str, "%Y-%m-%d")
        except ValueError:
            continue
        if published < cutoff:
            continue

        arxiv_id_url = entry.findtext(f"{{{ns}}}id") or ""
        papers.append({
            "title":     (entry.findtext(f"{{{ns}}}title") or "").strip().replace("\n", " "),
            "authors":   [a.findtext(f"{{{ns}}}name") or "" for a in entry.findall(f"{{{ns}}}author")][:3],
            "summary":   (entry.findtext(f"{{{ns}}}summary") or "").strip()[:300],
            "url":       arxiv_id_url.replace("abs", "abs"),  # keep canonical URL
            "published": published_str,
        })

    return papers[:8]


@celery_app.task(
    name="app.workers.autoresearch_tasks.weekly_paper_digest",
    max_retries=1,
)
def weekly_paper_digest() -> dict:
    """
    Fetch recent adversarial ML papers from ArXiv and broadcast a digest.
    Runs every Monday via Celery Beat.
    """
    logger.info("Paper digest: fetching recent adversarial ML papers")
    papers = _fetch_recent_papers()

    if not papers:
        logger.info("Paper digest: no new papers found")
        return {"status": "empty"}

    publish_event({
        "type": "autoresearch_discovery",
        "data": {
            "papers_scanned": len(papers),
            "attacks_submitted": 0,
            "discoveries": [
                {
                    "title": p["title"],
                    "url":   p["url"],
                    "published": p["published"],
                }
                for p in papers
            ],
            "timestamp": datetime.utcnow().isoformat(),
        },
    })

    logger.info("Paper digest: broadcast %d papers", len(papers))
    return {"status": "ok", "papers": len(papers)}
