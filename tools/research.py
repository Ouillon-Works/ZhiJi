"""Curate a reading queue, never content for the live model. No inputs from the app."""

from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
import re
from time import sleep
from urllib.parse import urlencode
from urllib.request import urlopen

API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
TOPICS = {
    "情绪与自我理解": 'TITLE:(rumination OR "self-compassion" OR "emotion regulation")',
    "睡眠和注意": "TITLE:sleep AND TITLE:(cognition OR attention OR memory OR emotion)",
    "压力与认知": 'TITLE:stress AND TITLE:("working memory" OR "executive function" OR "decision making")',
    "照护与社会支持": "TITLE:(caregiver OR caregiving) AND TITLE:(support OR respite OR wellbeing OR burden)",
}


def search(topic, start, end):
    query = (
        f"SRC:MED AND FIRST_PDATE:[{start} TO {end}] AND "
        f'(PUB_TYPE:"Systematic Review" OR PUB_TYPE:"Meta-Analysis") AND ({topic})'
    )
    url = API + "?" + urlencode({"query": query, "format": "json", "pageSize": 50})
    for attempt in range(3):
        try:
            with urlopen(url, timeout=25) as response:
                return json.load(response)["resultList"]["result"]
        except (OSError, ValueError, KeyError):
            if attempt == 2:
                raise
            sleep(2**attempt)


def candidates(rows, start, end, seen):
    for row in sorted(
        rows, key=lambda x: x.get("firstPublicationDate") or "", reverse=True
    ):
        pmid = str(row.get("pmid", ""))
        title = " ".join((row.get("title") or "").split())
        kind = (row.get("pubType") or "").lower().replace("-", " ")
        when = row.get("firstPublicationDate") or ""
        if (
            not re.fullmatch("[0-9]{1,10}", pmid)
            or pmid in seen
            or not title
            or not str(start) <= when <= str(end)
            or row.get("source") != "MED"
            or not ("systematic review" in kind or "meta analysis" in kind)
            or re.search(
                "retract|protocol|withdrawn|erratum|correction|expression of concern",
                title + " " + kind,
                re.I,
            )
        ):
            continue
        seen.add(pmid)
        # Only allow generated links. Treat all external titles as inert code, not Markdown.
        yield f"- {when} · [PMID {pmid}](https://pubmed.ncbi.nlm.nih.gov/{pmid}/) · `" + title[
            :320
        ].replace(
            "`", "’"
        ) + "`"


def report(end, fetch=search):
    start = end - timedelta(days=89)
    seen = set()
    lines = [
        f"# 知己 · 待审书目（{end}）",
        "",
        f"欧洲 PMC 检索：{start} 至 {end} 发表的系统综述或荟萃分析。各主题最多展示 5 条，可能重复往期。",
        "这是选读线索，不是证据结论。请核对全文、撤稿情况、适用人群、局限和反例，切勿据标题修改建议。",
        "",
    ]
    for name, query in TOPICS.items():
        lines += [f"## {name}", ""]
        batch = []
        for ref in candidates(fetch(query, start, end), start, end, seen):
            batch.append(ref)
            if len(batch) == 5:
                break
        lines.extend(batch or ["本轮没有新的匹配条目。"])
        lines.append("")
    return "\n".join(lines)


if __name__ == "__main__":
    output = Path("dist/reading-list.md")
    output.parent.mkdir(exist_ok=True)
    output.write_text(report(datetime.now(timezone.utc).date()), encoding="utf8")
    print(output)
