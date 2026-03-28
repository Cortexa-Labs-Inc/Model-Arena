"""
Literature Scanner — searches for recent adversarial ML papers and techniques.
Uses web search (via httpx) to fetch recent ArXiv abstracts and security blogs.
Feeds discovered ideas to the attack synthesizer.
"""
import json
import logging
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone

import httpx

logger = logging.getLogger(__name__)

ARXIV_SEARCH_QUERIES = [
    "adversarial attacks language models 2024 2025",
    "jailbreaking large language models novel",
    "adversarial robustness image classifiers benchmark",
    "prompt injection attacks LLM new",
    "universal adversarial perturbations deep learning",
    "black-box adversarial attacks transferability",
    "adversarial attacks multimodal vision language",
    "tabular data adversarial robustness",
]

ARXIV_API = "https://export.arxiv.org/api/query"


@dataclass
class PaperSummary:
    title: str
    abstract: str
    authors: list[str]
    published: str
    arxiv_id: str
    categories: list[str] = field(default_factory=list)
    relevance_score: float = 0.0


@dataclass
class AttackIdea:
    title: str
    description: str
    attack_type: str          # gradient_based / black_box / prompt_injection / jailbreak / etc.
    target_model_types: list[str]
    novelty_score: float      # 0-1, how novel this is vs. existing attacks
    source: str               # paper title or "synthesized"
    key_mechanism: str        # core algorithmic idea


def _parse_arxiv_response(xml: str) -> list[PaperSummary]:
    """Simple XML parser for ArXiv API response."""
    papers = []

    # Extract entries
    entry_pattern = re.compile(r"<entry>(.*?)</entry>", re.DOTALL)
    title_pattern = re.compile(r"<title>(.*?)</title>", re.DOTALL)
    abstract_pattern = re.compile(r"<summary>(.*?)</summary>", re.DOTALL)
    id_pattern = re.compile(r"<id>(.*?)</id>")
    published_pattern = re.compile(r"<published>(.*?)</published>")
    author_pattern = re.compile(r"<name>(.*?)</name>")
    category_pattern = re.compile(r'<category term="([^"]+)"')

    for entry_match in entry_pattern.finditer(xml):
        entry = entry_match.group(1)
        title_m = title_pattern.search(entry)
        abstract_m = abstract_pattern.search(entry)
        id_m = id_pattern.search(entry)
        pub_m = published_pattern.search(entry)

        if not (title_m and abstract_m):
            continue

        title = re.sub(r"\s+", " ", title_m.group(1)).strip()
        abstract = re.sub(r"\s+", " ", abstract_m.group(1)).strip()
        arxiv_id = id_m.group(1).split("/")[-1] if id_m else ""
        published = pub_m.group(1)[:10] if pub_m else ""
        authors = author_pattern.findall(entry)[:3]
        categories = category_pattern.findall(entry)

        papers.append(PaperSummary(
            title=title,
            abstract=abstract[:800],
            authors=authors,
            published=published,
            arxiv_id=arxiv_id,
            categories=categories,
        ))

    return papers


async def fetch_recent_papers(max_per_query: int = 5) -> list[PaperSummary]:
    """Fetch recent adversarial ML papers from ArXiv."""
    all_papers = []
    seen_ids = set()

    async with httpx.AsyncClient(timeout=30) as client:
        for query in ARXIV_SEARCH_QUERIES[:4]:  # Limit queries per run
            try:
                params = {
                    "search_query": f"all:{query}",
                    "start": 0,
                    "max_results": max_per_query,
                    "sortBy": "submittedDate",
                    "sortOrder": "descending",
                }
                resp = await client.get(ARXIV_API, params=params)
                resp.raise_for_status()

                papers = _parse_arxiv_response(resp.text)
                for p in papers:
                    if p.arxiv_id not in seen_ids:
                        seen_ids.add(p.arxiv_id)
                        all_papers.append(p)

            except Exception as exc:
                logger.warning("ArXiv fetch failed for query '%s': %s", query, exc)

    logger.info("Literature scanner found %d papers", len(all_papers))
    return all_papers


def papers_to_context(papers: list[PaperSummary]) -> str:
    """Format papers into a concise context string for the LLM synthesizer."""
    lines = []
    for i, p in enumerate(papers[:10], 1):
        lines.append(
            f"[{i}] {p.title} ({p.published})\n"
            f"    Abstract: {p.abstract[:300]}..."
        )
    return "\n\n".join(lines)


def existing_attacks_context() -> str:
    """Return a description of all currently registered attacks."""
    try:
        from app.attacks.registry import all_attacks
        attacks = all_attacks()
        lines = [
            f"- {slug}: {atk.name} ({atk.attack_type}) — targets {atk.supported_model_types}"
            for slug, atk in attacks.items()
        ]
        return "\n".join(lines)
    except Exception:
        return "(attack registry unavailable)"
