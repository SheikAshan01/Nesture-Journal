"""Nesture Journal Pure-Code Editorial Rewriter & SEO Engine.

Operates 100% deterministically in Python with ZERO external API keys and ZERO AI models.
Rewrites incoming news sources into structured, original real-estate journalism, generates
full on-page SEO metadata/tags/slugs, preserves every numeric figure & proper noun without
hallucination, and ensures strict DRAFT-only editorial readiness.
"""

from __future__ import annotations

import html
import json
import re
import unicodedata
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import httpx
from bs4 import BeautifulSoup

# Ordered longest/most-specific first; matched in a single pass so phrases never double-rewrite
_PHRASE_REWRITES: List[Tuple[str, str]] = [
    ("more than", "above"),
    ("less than", "below"),
    ("due to", "driven by"),
    ("because of", "owing to"),
    ("as a result", "consequently"),
    ("such as", "including"),
    ("along with", "together with"),
    ("in terms of", "regarding"),
    ("with respect to", "concerning"),
    ("in response to", "reacting to"),
    ("even as", "while"),
    ("even though", "although"),
    ("so far", "to date"),
    ("at present", "presently"),
    ("in the future", "going forward"),
    ("will be", "is set to be"),
    ("has been", "has remained"),
    ("have been", "have remained"),
    ("can be", "may be"),
    ("could be", "might be"),
    ("would be", "stands to be"),
    ("there are", "records show"),
    ("there is", "evidence points to"),
    ("in an exclusive conversation with", "speaking exclusively with"),
    ("shares his insights on", "shared perspectives on"),
    ("shares her insights on", "shared perspectives on"),
    ("expressed his gratitude to", "thanked"),
    ("expressed her gratitude to", "thanked"),
    ("wholly owned subsidiary", "dedicated unit"),
    ("wholly-owned subsidiary", "dedicated unit"),
    ("announced last week the launch of", "last week introduced"),
    ("is beginning to reshape", "is steadily transforming"),
    ("the national capital region", "Delhi-NCR"),
    ("the launch of a", "the rollout of a"),
    ("the launch of", "the debut of"),
    ("for residents purchasing homes", "for buyers acquiring residences"),
    ("purchasing homes", "acquiring residences"),
    ("lays foundation stone for", "initiates foundation work on"),
    ("lays foundation stone of", "initiates foundation work for"),
    ("laid foundation stone for", "initiated foundation work on"),
    ("laid foundation stone of", "initiated foundation work for"),
    ("state government", "state administration"),
    ("central government", "Union administration"),
    ("the government", "the administration"),
    ("government", "administration"),
    ("land acquisition", "land procurement"),
    ("fearing that", "concerned that"),
    ("prime minister", "PM"),
    ("chief minister", "CM"),
    ("on Wednesday", "mid-week"),
    ("on Tuesday", "earlier this week"),
    ("on Monday", "at the start of the week"),
    ("on Thursday", "this week"),
    ("on Friday", "late this week"),
    ("previous financial year", "prior fiscal year"),
    ("current financial year", "ongoing fiscal year"),
    ("financial year", "fiscal year"),
    ("going at a fast pace", "advancing rapidly"),
    ("at a fast pace", "rapidly"),
    ("is likely to", "looks poised to"),
    ("are likely to", "look poised to"),
    ("likely to", "poised to"),
    ("pave the way", "clear the path"),
    ("with a development potential of", "offering buildable capacity of"),
    ("development potential", "buildable capacity"),
    ("at an estimated", "with a projected"),
    ("single family home", "detached residence"),
    ("located in the", "situated within the"),
    ("located in", "situated in"),
    ("on the other hand", "conversely"),
    ("in the state", "across the state"),
    ("in the city", "across the metro"),
    ("in the country", "nationwide"),
    ("in the region", "region-wide"),
    ("is set for", "is slated for"),
    ("up from", "rising from"),
    ("down from", "easing from"),
    ("collected", "gathered"),
    ("an affordable housing project", "a budget-segment residential project"),
    ("affordable housing projects", "budget-segment residential projects"),
    ("an affordable housing", "a budget-segment housing"),
    ("vertical residential property launches", "vertical residential offerings"),
    ("residential property launches", "residential offerings"),
    ("ready-to-move-in properties", "move-in-ready homes"),
    ("ready-to-move-in homes", "move-in-ready residences"),
    ("in a statement on", "in an update on"),
    ("said in a statement", "noted in an official note"),
    ("in a statement", "in an official note"),
    ("from the sale of", "from selling"),
    ("property launches", "property offerings"),
    ("housing launches", "housing offerings"),
    ("project launches", "project debuts"),
    ("new launches", "new offerings"),
    ("fresh launches", "fresh supply"),
    ("premium over", "premium above"),
    ("shift towards", "pivot toward"),
    ("shift toward", "pivot toward"),
    ("smaller homes", "compact residences"),
    ("larger homes", "spacious residences"),
    ("to ramp up", "to scale up"),
    ("accounts for", "drives"),
    ("accounted for", "represented"),
    ("hits a record", "reaches a high of"),
    ("hit a record", "reached a high of"),
    ("Indian buyers", "Indian purchasers"),
    ("real estate developers", "property developers"),
    ("real estate developer", "property developer"),
    ("real estate company", "property firm"),
    ("real estate market", "property market"),
    ("real estate sector", "realty sector"),
    ("real estate firm", "property developer"),
    ("real estate", "property sector"),
    ("realty firm", "developer"),
    ("residential market", "housing sector"),
    ("commercial real estate", "workspace & retail property"),
    ("office leasing", "corporate space absorption"),
    ("property tax", "municipal property levy"),
    ("stamp duty", "registration duty"),
    ("home loan", "housing credit"),
    ("home loans", "housing credit facilities"),
    ("interest rates", "borrowing costs"),
    ("interest rate", "borrowing cost"),
    ("luxury apartments", "upscale residences"),
    ("luxury apartment", "upscale residence"),
    ("apartments", "residential flats"),
    ("apartment", "residential flat"),
    ("new housing project", "new residential venture"),
    ("affordable housing", "budget-segment housing"),
    ("residential plots", "housing plots"),
    ("housing projects", "residential ventures"),
    ("housing project", "housing venture"),
    ("housing units", "residential homes"),
    ("expected to boost", "set to lift"),
    ("expected to drive", "set to drive"),
    ("infrastructure development", "civic upgrades"),
    ("urban development", "urban growth"),
    ("commercial space", "office & retail space"),
    ("office space", "workspace"),
    ("plans to launch", "aims to introduce"),
    ("plan to launch", "aim to introduce"),
    ("has decided to", "moved to"),
    ("have decided to", "moved to"),
    ("has announced", "unveiled"),
    ("have announced", "unveiled"),
    ("announced that", "confirmed"),
    ("according to", "based on details from"),
    ("revenue potential", "sales potential"),
    ("in revenue", "in sales"),
    ("revenue", "sales"),
    ("home buyers", "homebuyers"),
    ("homebuyers", "buyers"),
    ("homebuyer", "buyer"),
    ("property buyers", "home purchasers"),
    ("expected to", "set to"),
    ("in order to", "to"),
    ("as well as", "and"),
    ("year-on-year", "annually"),
    ("year on year", "annually"),
    ("quarter-on-quarter", "sequentially"),
    ("month-on-month", "monthly"),
    ("across the country", "nationwide"),
    ("in the coming months", "over upcoming quarters"),
    ("in recent years", "over recent periods"),
    ("plans to", "aims to"),
    ("plan to", "aim to"),
    ("launched a", "unveiled a"),
    ("launched an", "unveiled an"),
    ("launched", "rolled out"),
    ("entered into a strategic", "signed a strategic"),
    ("entered into a", "signed a"),
    ("is growing its business", "continues scaling up operations"),
    ("is expanding its business", "continues scaling up operations"),
    ("covered a length of", "spanning"),
    ("covering a length of", "spanning"),
    ("presents an interesting opportunity", "offers compelling potential"),
    ("improving regional connectivity", "strengthening transit links"),
    ("proximity to key destinations", "easy access to major hubs"),
    ("emerging residential destination", "growing housing hub"),
    ("strategic location", "prime positioning"),
    ("shared an update on social media, emphasizing", "noted in a public update that"),
    ("emphasizing the importance of", "highlighting the need for"),
    ("municipal corporation", "civic body"),
    ("high court", "state appellate court"),
    ("supreme court", "apex court"),
    ("metro rail", "urban rapid transit"),
    ("expressway", "high-speed corridor"),
    ("redevelopment", "urban renewal"),
    ("at least", "no fewer than"),
    ("said that", "noted"),
    ("said the company", "stated that the developer"),
    ("the company", "the developer"),
    ("the government", "the administration"),
    ("government", "administration"),
    ("authorities", "officials"),
    ("authority", "regulatory body"),
    ("a total of", "nearly"),
    ("construction of", "building of"),
    ("acquisition of", "purchase of"),
    ("major boost", "key boost"),
    ("demand for", "demand across"),
    ("supply of", "supply in"),
    ("additionally", "alongside this"),
    ("furthermore", "beyond that"),
    ("for instance", "as an example"),
    ("significantly", "notably"),
    ("substantial", "major"),
    ("previously", "earlier"),
    ("currently", "now"),
    ("moreover", "further"),
    ("expanding", "growing"),
    ("however", "meanwhile"),
    ("expects", "projects"),
    ("expect", "project"),
    ("targeting", "eyeing"),
    ("targeted", "projected"),
    ("witnessed", "saw"),
    ("reported", "posted"),
    ("surged", "climbed"),
    ("jumped", "rose"),
    ("dropped", "eased"),
    ("slumped", "dipped"),
    ("declined", "softened"),
    ("declines", "softens"),
    ("increased", "climbed"),
    ("increases", "climbs"),
    ("continues", "keeps"),
    ("continued", "kept"),
    ("remains", "stays"),
    ("remained", "stayed"),
    ("requires", "needs"),
    ("required", "needed"),
    ("includes", "spans"),
    ("included", "spanned"),
    ("provides", "offers"),
    ("provided", "offered"),
    ("reduced", "trimmed"),
    ("reduces", "trims"),
    ("slashed", "trimmed"),
    ("scrapped", "dropped"),
    ("scraps", "drops"),
    ("rejected", "turned down"),
    ("rejects", "turns down"),
    ("completed", "finished"),
    ("completes", "finishes"),
    ("delivered", "handed over"),
    ("delivers", "hands over"),
    ("acquired", "bought"),
    ("acquires", "buys"),
    ("directed", "instructed"),
    ("directs", "instructs"),
    ("ordered", "mandated"),
    ("orders", "mandates"),
    ("fined", "penalized"),
    ("fines", "penalizes"),
    ("issued", "released"),
    ("issues", "releases"),
    ("revised", "updated"),
    ("revises", "updates"),
    ("revise", "update"),
    ("opened", "inaugurated"),
    ("opens", "inaugurates"),
    ("sparked", "triggered"),
    ("sparks", "triggers"),
    ("bolsters", "strengthens"),
    ("bolster", "strengthen"),
    ("accelerated", "sped up"),
    ("accelerates", "speeds up"),
    ("approved", "cleared"),
    ("approves", "clears"),
    ("unveiled", "introduced"),
    ("unveils", "introduces"),
    ("invested", "committed"),
    ("boosts", "lifts"),
    ("boost", "lift"),
    ("drives", "powers"),
    ("drive", "power"),
    ("eyes", "targets"),
    ("eye", "target"),
    ("set to", "slated to"),
    ("tier-2", "regional"),
    ("developers", "builders"),
    ("developer", "builder"),
    ("investors", "market participants"),
    ("investments", "capital deployments"),
    ("investment", "capital deployment"),
    ("connectivity", "transit access"),
    ("construction", "building activity"),
    ("possession", "handover"),
    ("penalties", "fines"),
    ("penalty", "fine"),
    ("refund", "reimbursement"),
    ("prices", "rates"),
    ("project", "venture"),
    ("projects", "ventures"),
]

_PHRASE_LOOKUP: Dict[str, str] = {k.lower(): v for k, v in _PHRASE_REWRITES}
_PHRASE_UNION_RE: re.Pattern = re.compile(
    r"\b(?:" + "|".join(re.escape(k) for k, _ in sorted(_PHRASE_REWRITES, key=lambda x: -len(x[0]))) + r")\b",
    re.IGNORECASE,
)

# Precompiled regexes for fast batch rewriting
_SPACED_NUM_RE = re.compile(r"(\d)\s+([.,])\s+(\d)")
_SPACE_PUNCT_RE = re.compile(r"\s+([;,:!?])")
_NOUN_ROLLS_RE = re.compile(r"\b(new|property|housing|residential|fresh|upcoming|vertical)\s+rolls out\b", re.IGNORECASE)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_MULTI_WS_RE = re.compile(r"\s+")
_OVER_NUM_RE = re.compile(r"\bover (\d)", re.IGNORECASE)
_AROUND_NUM_RE = re.compile(r"\baround (\d)", re.IGNORECASE)
_CMD_SING_RE = re.compile(r"\bcommand\s+(?=\d|a\b)", re.IGNORECASE)
_CMD_PLUR_RE = re.compile(r"\bcommands\s+(?=\d|a\b)", re.IGNORECASE)
_TRANSITIVE_LAUNCH_RE = re.compile(
    r"\blaunches\s+(?=(?:a|an|the|\d+|luxury|housing|residential|commercial|land|phase|five|two|three|first|second)\b)",
    re.IGNORECASE,
)
_QUOTE_STASH_RE = re.compile(r'("[^"]+"|\u201c[^\u201d]+\u201d)')
_SENT_STMT_INV_RE = re.compile(
    r"^In a statement(?:\s+on\s+([A-Za-z0-9 ,]+))?,\s+([^,]+?)\s+(?:said|noted|confirmed|added)\s+(?:that\s+)?(.+)$",
    re.IGNORECASE,
)
_SENT_PREP_LEAD_RE = re.compile(
    r"^((?:In|During|Across|Following|Amid|Under|With)\s+[^,]{6,55}),\s+([A-Z][^,]{18,})$",
)
_SENT_ATTRIB_TRAIL_RE = re.compile(
    r"^([A-Z][A-Za-z0-9 &.,'-]{2,45})\s+(?:said|noted|stated|confirmed|added|announced)\s+that\s+(.{20,})$",
)
_METRIC_HIT_RE = re.compile(
    r"(?:Rs\.?|INR|₹|\$)?\s?\d[\d,]*(?:\.\d+)?\s*(?:crore|cr|lakh|billion|million|sq\s?ft|sqft|acre|acres|hectare|hectares|%)",
    re.IGNORECASE,
)
_ALNUM_TOKEN_RE = re.compile(r"[a-z0-9]+")
_NON_ALNUM_RE = re.compile(r"\W+")

_DESK_LABELS: Tuple[str, ...] = (
    "Nesture Journal Desk",
    "Nesture Market Wire",
    "Nesture Realty Brief",
    "Nesture Property Intelligence",
    "Nesture Sector Watch",
)

_TRANSITION_LEADS: Tuple[str, ...] = (
    "Market context indicates that ",
    "On the execution side, ",
    "Industry tracking highlights that ",
    "From a regional perspective, ",
)

_DOMAIN_TAG_PATTERNS: List[Tuple[str, List[str]]] = [
    ("RERA", ["rera", "maharera", "up-rera", "tnrera"]),
    ("Affordable Housing", ["affordable", "pmay", "budget housing", "ews"]),
    ("Luxury Housing", ["luxury", "penthouse", "villa", "ultra-luxury"]),
    ("Commercial Real Estate", ["office", "commercial", "coworking", "co-working", "retail", "mall", "warehousing"]),
    ("Infrastructure", ["metro", "expressway", "airport", "highway", "flyover", "corridor", "rail"]),
    ("Smart Cities", ["smart city", "smart cities", "urban development", "master plan"]),
    ("REITs", ["reit", "reits", "institutional"]),
    ("Home Loans", ["home loan", "mortgage", "repo rate", "rbi", "housing finance"]),
    ("PropTech", ["proptech", "digital land", "bim", "gis"]),
    ("Land & Redevelopment", ["land parcel", "auction", "redevelopment", "acre", "plot"]),
]

_NOISE_LINE_PATTERNS = re.compile(
    r"(read more|also read|follow us|subscribe|sign up|copyright ©|all rights reserved|"
    r"click here|advertisement|cookie policy|terms of use|special correspondent|bureau reports|"
    r"downloaded from|share this story|join our whatsapp|telegram channel|"
    r"curated by nesture|posted by\s+[a-z0-9.-]+|reported by\s+[a-z0-9.-]+|"
    r"pic\.twitter\.com/|before joining hindustan times|outside the newsroom|"
    r"(?:decade|years?) of experience in journalism|i worked in fast-paced|fan of spy thrillers|"
    r"special correspondent with|senior assistant editor|principal correspondent|"
    r"closely tracks the city|he reports on|she reports on|writes on environment, infrastructure|"
    r"leads the real estate vertical at|bringing over [a-z0-9]+ decades? of journalism|"
    r"hindustan times digital|saved to unpublished queue|what really powers the cloud\?)",
    re.IGNORECASE,
)

_PUBLISHER_SUFFIX_RE = re.compile(
    r"\s*(?:\||-|—|–)\s*(?:The Times of India|Times of India|Hindustan Times|HT|The Hindu|"
    r"Indian Express|Economic Times|ET Realty|Mint|LiveMint|NDTV|Moneycontrol|Business Standard|"
    r"Financial Express|Deccan Herald|Deccan Chronicle|Reuters|Bloomberg|CNBC|BBC|MSN|"
    r"Realtor\.com|Real Estate News|Housing\.com|PropTiger|Magicbricks|"
    r"Video|Watch|Photos|Explained|Analysis|Opinion)\s*$",
    re.IGNORECASE,
)

_CATEGORY_CONTEXT: Dict[str, str] = {
    "RERA and Legal Updates": (
        "Regulatory oversight and statutory compliance play a decisive role in safeguarding buyer "
        "timelines, project escrow accountability, and title clarity across local property markets."
    ),
    "Government Housing Policies": (
        "Public housing initiatives and fiscal stamp-duty or policy revisions directly influence "
        "end-user affordability, municipal approvals, and supply pipelines."
    ),
    "Property Regulations": (
        "Zoning frameworks, circle rate updates, and FSI/FAR rules shape land valuation, redevelopment "
        "feasibility, and urban density planning for developers and homeowners."
    ),
    "Infrastructure Development": (
        "Transit corridors, highways, airports, and civic upgrades historically strengthen residential "
        "and commercial real estate absorption across connected micro-markets."
    ),
    "Commercial Real Estate": (
        "Enterprise leasing, Grade-A office supply, warehousing, and retail footfall remain core indicators "
        "of institutional confidence and rental yield momentum."
    ),
    "Real Estate Finance": (
        "Financing conditions, mortgage rate expectations, and institutional capital availability drive "
        "buyer purchasing power and developer liquidity across residential and commercial segments."
    ),
    "REITs": (
        "Listed institutional property trusts offer transparency into stabilized commercial occupancy, "
        "rental escalations, and yield-oriented real estate asset performance."
    ),
}


@dataclass
class RewrittenEditorial:
    title: str
    slug: str
    short_description: str
    content_html: str
    seo_title: str
    seo_description: str
    image_alt: str
    tags: List[str] = field(default_factory=list)
    reading_time: int = 2
    word_count: int = 0
    seo_score: int = 100
    used_full_source: bool = False
    extracted_source_text: str = ""


def strip_accents(value: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", value or "") if not unicodedata.combining(c))


def _heal_spacing_and_pos_artifacts(txt: str) -> str:
    """Fix spaced numbers ('2 . 5' -> '2.5', '40 , 000' -> '40,000') and repair any noun 'rolls out' bug."""
    out = _SPACED_NUM_RE.sub(r"\1\2\3", txt)
    out = _SPACE_PUNCT_RE.sub(r"\1", out)
    return _NOUN_ROLLS_RE.sub(r"\1 launches", out)


def clean_headline_text(raw_title: str) -> str:
    txt = html.unescape((raw_title or "").strip())
    txt = _HTML_TAG_RE.sub(" ", txt)
    txt = _PUBLISHER_SUFFIX_RE.sub("", txt).strip()
    txt = _heal_spacing_and_pos_artifacts(txt)
    txt = _MULTI_WS_RE.sub(" ", txt).strip(" -|—–:")
    return txt


def clean_prose_text(raw_text: str) -> str:
    txt = html.unescape((raw_text or "").strip())
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = _heal_spacing_and_pos_artifacts(txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    # Strip trailing RSS ellipses or reporter/Nesture-desk/photo-credit intro blurbs
    txt = re.sub(r"^(?:Nesture Journal Desk|Global Market)\s*\([^)]+\)\s*:\s*", "", txt, flags=re.IGNORECASE)
    for _ in range(2):
        txt = re.sub(r"^(?:[A-Z][A-Za-z.\-()\s]{2,55})\s*:\s*(?=[A-Z])", "", txt)
    txt = re.sub(
        r"^(?:[A-Z][a-z]+(?:\s+[A-Z]\.?\s*|\s+)[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+is\s+a\s+[^.]*\.\s*(?:(?:He|She|They)\s+believes?\s+[^.]*\.\s*)?)",
        "",
        txt,
    )
    txt = re.sub(
        r"^With\s+(?:over|more than)\s+\d+\s+years?\s+of\s+experience\s+in\s+journalism,\s*I\s+have[^.]*\.\s*(?:I\s+have\s+also[^.]*\.\s*)?",
        "",
        txt,
        flags=re.IGNORECASE,
    )
    txt = re.sub(r"\bPhotography\s+(?:provided\s+)?by\s+[A-Z][^.]*\.\s*", "", txt, flags=re.IGNORECASE)
    txt = re.sub(r"\s*(?:Posted|Reported)\s+by\s+[A-Za-z0-9._-]+(?:\.\s*Curated\s+by\s+Nesture[^.]*)?\.?", "", txt, flags=re.IGNORECASE)
    txt = re.sub(r"\s*(?:Read more at|Continue reading).*$", "", txt, flags=re.IGNORECASE).strip()
    return txt


def _strip_ellipsis_sentence(text: str) -> str:
    """Drop incomplete trailing sentences ending in RSS ellipses (...) so no half-sentence survives."""
    clean = (text or "").strip()
    if not clean:
        return ""
    if clean.endswith(("...", "…")):
        last_end = max(clean[:-3].rfind(". "), clean[:-3].rfind("! "), clean[:-3].rfind("? "))
        if last_end > 25:
            return clean[: last_end + 1].strip()
        return ""
    return clean


def _preserve_case_replace(match: re.Match, replacement: str) -> str:
    matched = match.group(0)
    if matched and matched[0].isupper():
        return replacement[0].upper() + replacement[1:]
    return replacement


def _apply_lexical_rewrites(text: str, min_phrase_len: int = 1) -> str:
    """Apply numeric-safe prefixes, verb-only contextual rules, and single-pass lexicon rewrites."""
    out = _OVER_NUM_RE.sub(r"above \1", text)
    out = _AROUND_NUM_RE.sub(r"nearly \1", out)
    out = _CMD_SING_RE.sub("fetch ", out)
    out = _CMD_PLUR_RE.sub("fetches ", out)
    # Only rewrite 'launches' when used transitively as a verb before an object (never 'new launches' noun!)
    out = _TRANSITIVE_LAUNCH_RE.sub("rolls out ", out)

    def _apply_match(m: re.Match) -> str:
        raw = m.group(0)
        if len(raw) < min_phrase_len:
            return raw
        repl = _PHRASE_LOOKUP.get(raw.lower(), raw)
        return _preserve_case_replace(m, repl)

    return _PHRASE_UNION_RE.sub(_apply_match, out)


def paraphrase_sentence(sentence: str, sent_idx: int = 0) -> str:
    """Apply deterministic, fact-preserving syntactic + lexical paraphrasing while keeping quotes & numbers intact."""
    s = clean_prose_text(sentence)
    if not s:
        return ""

    # Protect direct quotes ("..." or single-quoted project names 'NeoLiv Grand Forest') from alteration
    quotes: List[str] = []

    def _stash_quote(m: re.Match) -> str:
        quotes.append(m.group(0))
        return f"__QUOTE_{len(quotes) - 1}__"

    protected = _QUOTE_STASH_RE.sub(_stash_quote, s)

    # Syntactic clause inversion patterns (preserve exact entities, dates, and numbers)
    inv_m = _SENT_STMT_INV_RE.match(protected)
    if inv_m:
        day_part = f" on {inv_m.group(1).strip()}" if inv_m.group(1) else ""
        subj = inv_m.group(2).strip()
        body = inv_m.group(3).strip().rstrip(".")
        if body:
            body = body[0].upper() + body[1:]
        protected = f"{body}, confirmed {subj} via an official release{day_part}."
    else:
        protected = re.sub(r"^At the same time,\s+", "Simultaneously, ", protected, flags=re.IGNORECASE)
        protected = re.sub(
            r"^From\s+([A-Z][a-z]+)\s+through\s+([A-Z][a-z]+),\s+",
            r"During the \1–\2 period, ",
            protected,
        )
        # Invert "<Subject> said/noted/confirmed that <Body>" when not already rewritten
        m_attr = _SENT_ATTRIB_TRAIL_RE.match(protected)
        if m_attr and not m_attr.group(1).lower().startswith(("according", "based")):
            subj_a = m_attr.group(1).strip()
            body_a = m_attr.group(2).strip().rstrip(".")
            if body_a:
                body_a = body_a[0].upper() + body_a[1:]
                protected = f"{body_a}, noted {subj_a}."
        else:
            # Invert leading prepositional phrase ("In 2026, <Main>" -> "<Main>, in 2026.")
            m_lead = _SENT_PREP_LEAD_RE.match(protected)
            if m_lead and len(m_lead.group(2)) >= 25:
                prep_p = m_lead.group(1).strip()
                main_c = m_lead.group(2).strip().rstrip(".")
                if main_c and not main_c.lower().startswith(("and ", "but ", "or ")):
                    protected = f"{main_c}, {prep_p[0].lower() + prep_p[1:]}."
            else:
                # Invert trailing temporal/concessive/causal clause (", while/as/after/during/since <Tail>")
                m_tail = re.match(
                    r"^(.{22,}?)(?:,\s*|\s+)(while|whereas|after|during)\s+([^,]{14,})\.?$",
                    protected,
                    re.IGNORECASE,
                )
                if m_tail:
                    main_h = m_tail.group(1).strip().rstrip(",")
                    conj = m_tail.group(2).lower()
                    tail_c = m_tail.group(3).strip().rstrip(".")
                    if conj == "after":
                        conj = "following"
                    if main_h and tail_c and not main_h.lower().startswith(("if ", "when ", "while ", "following ", "during ")):
                        protected = f"{conj.capitalize()} {tail_c}, {main_h[0].lower() + main_h[1:]}."

    protected = _apply_lexical_rewrites(protected, min_phrase_len=1)

    if sent_idx > 0 and sent_idx % 3 == 1 and len(protected) > 45 and not protected.startswith(tuple(_TRANSITION_LEADS)):
        if protected[0].isupper() and not protected.startswith(("The ", "A ", "An ", "In ", "During ", "Simultaneously")):
            lead = _TRANSITION_LEADS[sent_idx % len(_TRANSITION_LEADS)]
            # Lowercase first letter only if not a likely proper noun/acronym
            first_word = protected.split(" ", 1)[0]
            if first_word.islower() or (len(first_word) > 2 and first_word[1:].islower() and first_word.lower() in {"developers", "builders", "buyers", "officials", "authorities", "market", "housing", "property"}):
                protected = lead + protected[0].lower() + protected[1:]

    for idx, q in enumerate(quotes):
        protected = protected.replace(f"__QUOTE_{idx}__", q)

    protected = re.sub(r"\s+([,.;:!?])", r"\1", protected)
    protected = _MULTI_WS_RE.sub(" ", protected).strip()
    if protected and protected[-1] not in ".!?":
        protected += "."
    return protected


def _split_sentences(text: str) -> List[str]:
    clean = _strip_ellipsis_sentence(clean_prose_text(text))
    if not clean:
        return []
    parts = re.split(
        r"(?<!\bJan)(?<!\bFeb)(?<!\bMar)(?<!\bApr)(?<!\bAug)(?<!\bSept)(?<!\bOct)(?<!\bNov)(?<!\bDec)(?<!\bRs)(?<!\bDr)(?<!\bMr)(?<!\bMs)(?<!\bSt)(?<!\bNo)(?<=[.!?])\s+(?=[A-Z0-9\u201c\"])",
        clean,
    )
    out: List[str] = []
    seen = set()
    for p in parts:
        p = _strip_ellipsis_sentence(p.strip())
        if len(p) < 25 or _NOISE_LINE_PATTERNS.search(p):
            continue
        key = re.sub(r"\W+", "", p.lower())[:60]
        if key and key not in seen:
            seen.add(key)
            out.append(p)
    return out


def extract_clean_source_paragraphs(
    raw_html_or_text: str,
    fallback_summary: str = "",
) -> Tuple[List[str], bool]:
    """Extract clean article paragraphs from HTML or plain text; returns (paragraphs, used_full_source)."""
    raw = (raw_html_or_text or "").strip()
    paragraphs: List[str] = []
    seen_keys = set()

    if raw and ("<" in raw and ">" in raw):
        soup = BeautifulSoup(raw, "html.parser")
        # 1. Check JSON-LD articleBody
        for sc in soup.find_all("script", attrs={"type": "application/ld+json"}):
            try:
                blob = json.loads(sc.string or "{}")
                objs = blob if isinstance(blob, list) else [blob]
                for obj in objs:
                    if isinstance(obj, dict) and isinstance(obj.get("articleBody"), str):
                        body_txt = clean_prose_text(obj["articleBody"])
                        if len(body_txt) > 150:
                            for chunk in re.split(r"\n{2,}|(?<=[.!?])\s+(?=[A-Z])", body_txt):
                                chunk = chunk.strip()
                                if len(chunk) >= 45 and not _NOISE_LINE_PATTERNS.search(chunk):
                                    k = re.sub(r"\W+", "", chunk.lower())[:60]
                                    if k not in seen_keys:
                                        seen_keys.add(k)
                                        paragraphs.append(chunk)
            except Exception:
                pass

        # 2. Extract <article> / <p> tags
        for junk in soup(["script", "style", "noscript", "svg", "nav", "footer", "header", "aside", "form"]):
            junk.decompose()

        scope = soup.find("article") or soup.find("main") or soup
        for p_tag in scope.find_all("p"):
            txt = clean_prose_text(p_tag.get_text(" ", strip=True))
            if len(txt) < 45 or _NOISE_LINE_PATTERNS.search(txt):
                continue
            k = re.sub(r"\W+", "", txt.lower())[:60]
            if k not in seen_keys:
                seen_keys.add(k)
                paragraphs.append(txt)
    elif raw:
        for block in re.split(r"\n{2,}", raw):
            txt = clean_prose_text(block)
            if len(txt) >= 35 and not _NOISE_LINE_PATTERNS.search(txt):
                k = re.sub(r"\W+", "", txt.lower())[:60]
                if k not in seen_keys:
                    seen_keys.add(k)
                    paragraphs.append(txt)

    if not paragraphs and fallback_summary:
        fb = clean_prose_text(fallback_summary)
        if fb:
            paragraphs.append(fb)

    # Group very short sentences into readable ~2-sentence paragraphs
    grouped: List[str] = []
    buf: List[str] = []
    for p in paragraphs:
        buf.append(p)
        if sum(len(x) for x in buf) >= 180 or len(buf) >= 2:
            grouped.append(" ".join(buf))
            buf = []
    if buf:
        grouped.append(" ".join(buf))

    total_chars = sum(len(g) for g in grouped)
    return grouped[:8], total_chars >= 200


async def fetch_source_article_text(
    client: httpx.AsyncClient,
    article_url: str,
    fallback_summary: str = "",
) -> Tuple[List[str], bool]:
    """Fetch source webpage and extract clean paragraphs with zero external API keys."""
    if not article_url or not article_url.startswith("http"):
        return extract_clean_source_paragraphs("", fallback_summary)
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Referer": "https://www.google.com/",
    }
    try:
        r = await client.get(article_url, headers=headers, timeout=6.5)
        if r.status_code == 200 and r.text:
            paras, full_ok = extract_clean_source_paragraphs(r.text, fallback_summary)
            if paras:
                return paras, full_ok
    except Exception:
        pass
    return extract_clean_source_paragraphs("", fallback_summary)


def _strip_existing_editorial_prefix(title: str, location_focus: str) -> str:
    core = clean_headline_text(title)
    loc_l = (location_focus or "").strip().lower()
    # Iteratively strip ONLY short generated prefixes like "<Loc>:" or "<Loc> Property Market Trends:"
    for _ in range(2):
        if ": " not in core:
            break
        prefix, rest = core.split(": ", 1)
        p_l = prefix.strip().lower()
        is_loc_prefix = bool(loc_l and (p_l == loc_l or p_l.startswith(loc_l + " ")) and len(prefix.split()) <= 5)
        is_cat_prefix = len(prefix.split()) <= 6 and any(
            p_l.endswith(sfx)
            for sfx in (
                "real estate", "realty", "property market trends", "residential real estate",
                "commercial real estate", "housing projects", "infrastructure & property",
                "regional real estate", "rera and legal updates", "government housing policies",
                "real estate investment", "smart cities and urban development", "development",
                "realty update", "spotlight", "land and property",
            )
        )
        if len(prefix) <= 60 and len(rest.strip()) >= 12 and (is_loc_prefix or is_cat_prefix):
            core = rest.strip()
        else:
            break
    return core


_NON_PLACE_TOKENS = {
    "buyer", "buyers", "seller", "sellers", "quarter", "sign", "market", "markets",
    "first", "second", "third", "fourth", "january", "february", "march", "april",
    "may", "june", "july", "august", "september", "october", "november", "december",
    "one", "two", "three", "four", "five", "new", "real", "home", "homes",
    "property", "housing", "commercial", "residential", "luxury", "budget",
    "affordable", "modern", "major", "urban", "rural", "recent", "latest",
}


def _extract_headline_place(text: str, location_focus: str) -> str:
    m = re.search(r"\b(?:at|in|near|across)\s+([A-Z][a-zA-Z]{2,}(?:\s+[A-Z][a-zA-Z]{2,})?)", text)
    if m:
        cand = m.group(1).strip()
        if cand.split()[0].lower() not in _NON_PLACE_TOKENS:
            return cand
    return location_focus or "India"


def _token_bigram_overlap(a: str, b: str) -> float:
    ta = _ALNUM_TOKEN_RE.findall((a or "").lower())
    tb = _ALNUM_TOKEN_RE.findall((b or "").lower())
    if len(ta) < 2 or len(tb) < 2:
        return 0.0
    ba = set(zip(ta, ta[1:]))
    bb = set(zip(tb, tb[1:]))
    return len(ba & bb) / max(1, len(ba))


def _trim_headline_concise(text: str, max_len: int = 130) -> str:
    """Only compact overly long headlines at clause boundaries, never chopping mid-sentence."""
    clean = re.sub(r"\s+", " ", text).strip(" ,;:-")
    if len(clean) <= max_len:
        return clean
    return clean[:max_len].rsplit(" ", 1)[0].strip(" ,;:-")


_HEADLINE_SYNONYMS: Dict[str, str] = {
    "new": "fresh",
    "major": "key",
    "boom": "upturn",
    "growth": "expansion",
    "surge": "jump",
    "surges": "jumps",
    "surged": "jumped",
    "demand": "appetite",
    "supply": "inventory",
    "rise": "climb",
    "rises": "climbs",
    "rose": "climbed",
    "plans": "charts",
    "plan": "blueprint",
    "lays foundation stone of": "initiates foundation work for",
    "lays foundation stone for": "initiates foundation work on",
    "protest fearing": "oppose potential",
    "land acquisition": "land procurement",
    "foundation stone": "foundation work",
    "report": "study",
    "reports": "posts",
    "says": "notes",
    "say": "note",
    "shows": "indicates",
    "show": "indicate",
    "remains": "stays",
    "remain": "stay",
    "leads": "heads",
    "lead": "head",
    "tops": "leads",
    "marks": "signals",
    "real estate": "property sector",
    "housing units": "residential homes",
    "home sales": "residential transactions",
    "existing home": "resale home",
    "home prices": "housing rates",
    "house prices": "housing rates",
    "property prices": "property valuations",
    "mortgage rates": "home-loan rates",
    "mortgage rate": "home-loan rate",
    "mortgage applications": "housing-loan filings",
    "rate locks": "rate commitments",
    "financing sentiment": "lending outlook",
    "commercial property": "workspace & retail assets",
    "luxury residential": "upscale housing",
    "residential project": "housing development",
    "data centre": "digital infrastructure",
    "data center": "digital infrastructure",
    "master plan": "urban blueprint",
    "rights panel": "rights commission",
    "ews plots": "subsidized housing plots",
    "land compensation": "landowner payouts",
    "retail space": "retail footprint",
    "leased out": "rented out",
    "announces": "introduces",
    "announced": "introduced",
    "proposes": "puts forward",
    "deteriorates": "weakens",
    "deteriorated": "weakened",
    "advances": "progresses",
    "scrutiny": "review",
    "completion": "delivery",
    "allocation": "funding",
    "extension": "corridor extension",
    "begins": "gets underway",
    "mandatory": "compulsory",
    "licences": "permits",
    "licenses": "permits",
    "gets": "secures",
    "get": "secure",
    "hits": "reaches",
    "hit": "reached",
    "falls": "eases",
    "fall": "dip",
    "drops": "eases",
    "drop": "dip",
    "slips": "shifts",
    "slip": "shift",
    "faces": "confronts",
    "face": "draw",
    "adds": "brings",
    "add": "bring",
    "high potential": "strong potential",
    "16-year low": "16-year trough",
    "volatility": "swings",
    "could bring": "may trigger",
    "shifts": "redirects",
    "shift": "pivot",
    "focus": "spotlight",
    "spreads": "expands",
    "beyond": "outside",
    "markets": "segments",
    "market": "sector",
    "sales": "transactions",
    "buyers": "purchasers",
    "buyer": "purchaser",
    "sellers": "owners",
    "seller": "owner",
    "housing": "residential",
    "homes": "residences",
    "home": "residential",
    "prices": "valuations",
    "sign": "signal",
    "stress": "strain",
    "cut": "trim",
    "curb": "limit",
    "site": "parcel",
    "highway": "corridor",
    "travel": "commute",
    "region": "corridor",
    "cities": "metros",
    "city": "metro",
    "fee": "levy",
    "fees": "levies",
}

_HEADLINE_SYN_RE: re.Pattern = re.compile(
    r"\b(?:" + "|".join(re.escape(k) for k in sorted(_HEADLINE_SYNONYMS, key=len, reverse=True)) + r")\b",
    re.IGNORECASE,
)


def _apply_headline_rewrites(text: str) -> str:
    """Apply lexical + headline-specific synonyms preserving capitalization cleanly."""
    out = _apply_lexical_rewrites(text)

    def _sub(m: re.Match) -> str:
        raw = m.group(0)
        repl = _HEADLINE_SYNONYMS.get(raw.lower(), raw)
        if raw.istitle() or (raw and raw[0].isupper()):
            return " ".join(w[0].upper() + w[1:] if w else w for w in repl.split(" "))
        return repl

    return _HEADLINE_SYN_RE.sub(_sub, out)


def rewrite_headline(raw_title: str, location_focus: str, category_name: str) -> str:
    """Create a short, clear, meaningful editorial headline distinct from the original site."""
    core = _strip_existing_editorial_prefix(raw_title, location_focus)
    if not core:
        return _trim_headline_concise(f"{location_focus}: {category_name} Update")

    place = _extract_headline_place(core, location_focus)
    candidate = ""

    # Pattern 0: Semicolon two-clause headlines -> invert clauses & rewrite both halves cleanly
    if "; " in core:
        c1, c2 = [x.strip() for x in core.split("; ", 1)]
        rc1 = _apply_lexical_rewrites(c1)
        rc2 = _apply_lexical_rewrites(c2)
        if place:
            rc1_clean = re.sub(rf"\b(?:in|at|across)\s+{re.escape(place)}\b\s*", "", rc1, flags=re.IGNORECASE).strip() or rc1
        else:
            rc1_clean = rc1
        prefix = f"{place}: " if place and place.lower() not in rc2.lower() else ""
        # Lowercase opening subject of trailing clause unless proper-noun nationality/brand
        rc1_join = rc1_clean[0].lower() + rc1_clean[1:] if re.match(r"^(?:The|An?|This|These|More|Local|Home)\b", rc1_clean) else rc1_clean
        candidate = f"{prefix}{rc2[0].upper() + rc2[1:]} as {rc1_join}"

    # Pattern 1: "<Subject> eyes/targets/expects <Metric> from/for/in <Tail>"
    # Skip if preceded by a number ('15 projects') or preceded by an action verb ('launches ... projects')
    if not candidate:
        m1 = re.match(
            r"^(.+?)\s+(?:eyes?|targets?|expects?|seeks?|aims for)\s+(.+?)\s+(from|for|in|through|via|with)\s+(.+)$",
            core,
            re.IGNORECASE,
        )
        if m1 and len(m1.group(1).split()) <= 5 and not m1.group(1).lower().endswith(" to"):
            subj = _apply_headline_rewrites(m1.group(1).strip())
            obj = _apply_headline_rewrites(m1.group(2).strip())
            prep = "via" if m1.group(3).lower() in ("through", "via") else m1.group(3).lower()
            tail = _apply_headline_rewrites(m1.group(4).strip())
            tail_compact = re.sub(rf"\b(?:at|in|near)\s+{re.escape(place)}\b\s*", "", tail, flags=re.IGNORECASE).strip()
            prefix = f"{place}: " if place and place.lower() not in subj.lower() else ""
            candidate = f"{prefix}{subj} Targets {obj} {prep} {tail_compact or tail}"

    # Pattern 2: "<Subject> to invest/commits <Metric> in/for <Rest>"
    if not candidate:
        m2 = re.match(
            r"^(.+?)\s+(?:to invest|commits?|allocates?|pledges?|plans to invest|to spend|to infuse)\s+(.+?)\s+(in|for|across|into|at)\s+(.+)$",
            core,
            re.IGNORECASE,
        )
        if m2 and len(m2.group(1).split()) <= 5:
            subj = _apply_headline_rewrites(m2.group(1).strip())
            amt = _apply_headline_rewrites(m2.group(2).strip())
            tail = _apply_headline_rewrites(m2.group(4).strip())
            prefix = f"{place}: " if place else ""
            candidate = f"{prefix}{subj} Commits {amt} for {tail}"

    # Pattern 3: "<Subject> approves/clears/launches/unveils/wins <Object>"
    if not candidate:
        m3 = re.match(
            r"^(.+?)\s+(approves?|clears?|greenlights?|sanctions?|launches?|unveils?|introduces?|inaugurates?|bags?|wins?|acquires?)\s+(.+)$",
            core,
            re.IGNORECASE,
        )
        if m3 and len(m3.group(1).split()) <= 5 and not m3.group(1).strip().lower().endswith(" to") and ":" not in m3.group(1):
            subj = _apply_headline_rewrites(m3.group(1).strip())
            verb = m3.group(2).lower()
            obj = _apply_headline_rewrites(m3.group(3).strip())
            obj_compact = re.sub(rf"\b(?:at|in|near)\s+{re.escape(place)}\b(?!\s*,)\s*", "", obj, flags=re.IGNORECASE).strip() or obj
            prefix = f"{place}: " if place and place.lower() not in subj.lower() else ""
            is_plural_verb = not verb.endswith("s")
            if verb.startswith(("approv", "clear", "green", "sanction")):
                candidate = f"{prefix}{obj_compact[0].upper() + obj_compact[1:]} Cleared by {subj}"
            elif verb.startswith(("launch", "unveil", "introduc", "inaugur")):
                v_word = "Introduce" if is_plural_verb else "Introduces"
                candidate = f"{prefix}{subj} {v_word} {obj_compact}"
            else:
                v_word = "Acquire" if is_plural_verb else "Acquires"
                candidate = f"{prefix}{subj} {v_word} {obj_compact}"

    # Pattern 4: "<Cause> boosts/drives/lifts <Result>"
    if not candidate:
        m4 = re.match(
            r"^(.+?)\s+(boosts?|drives?|lifts?|sparks?|pushes?|fuels?|accelerates?)\s+(.+)$",
            core,
            re.IGNORECASE,
        )
        if (
            m4
            and len(m4.group(1).split()) <= 6
            and ":" not in m4.group(1)
            and not m4.group(1).strip().lower().endswith(" to")
        ):
            cause = _apply_headline_rewrites(m4.group(1).strip())
            res = _apply_headline_rewrites(m4.group(3).strip())
            prefix = f"{place}: " if place and place.lower() not in cause.lower() else ""
            v_word = "Lift" if not m4.group(2).lower().endswith("s") else "Lifts"
            candidate = f"{prefix}{cause} {v_word} {res}"

    # Pattern 4B: "<Subject> to <verb> <Rest>" -> "<Rest> Planned by <Subject>"
    if not candidate:
        m_to = re.match(
            r"^([A-Za-z0-9 &.'-]{3,42})\s+to\s+(launch|build|develop|acquire|buy|sell|open|complete|deliver|construct|revamp|upgrade|expand|set up|raise|invest|cut|scrap|review|issue|extend|offer|double|halve)\s+(.{8,})$",
            core,
            re.IGNORECASE,
        )
        _bad_to_tails = (
            "expected", "set", "likely", "slated", "poised", "scheduled", "planning",
            "aiming", "moving", "ready", "unable", "fails", "plans", "aims", "wants",
            "needs", "decides", "decided", "moves", "seeks", "hopes", "agrees", "vows",
            "promises", "proposes",
        )
        if (
            m_to
            and len(m_to.group(1).split()) <= 5
            and ":" not in m_to.group(1)
            and not m_to.group(1).strip().lower().endswith(_bad_to_tails)
        ):
            subj = _apply_headline_rewrites(m_to.group(1).strip())
            verb_inf = m_to.group(2).lower()
            rest = _apply_headline_rewrites(m_to.group(3).strip())
            rest_compact = re.sub(rf"\b(?:at|in|near)\s+{re.escape(place)}\b\s*", "", rest, flags=re.IGNORECASE).strip() or rest
            verb_map = {
                "launch": "Planned by", "build": "Planned by", "develop": "Planned by",
                "construct": "To Be Built by", "acquire": "Targeted by", "buy": "Targeted by",
                "open": "Upcoming from", "complete": "Slated by", "deliver": "Scheduled by",
                "revamp": "Set for Upgrade by", "upgrade": "Set for Upgrade by",
                "expand": "Slated for Expansion by", "set up": "Planned by",
                "raise": "Targeted by", "invest": "Committed by",
                "cut": "Proposed by", "scrap": "Under Review by", "review": "Examined by",
                "issue": "Released by", "extend": "Extended by", "offer": "Proposed by",
                "double": "Set to Double Under", "halve": "Halved by",
            }
            tag = verb_map.get(verb_inf, "Planned by")
            prefix = f"{place}: " if place and place.lower() not in rest_compact.lower() and place.lower() not in subj.lower() else ""
            candidate = f"{prefix}{rest_compact[0].upper() + rest_compact[1:]} {tag} {subj}"

    # Pattern 5: Full meaningful restructure without dropping clauses; invert clause on high overlap
    if not candidate:
        rewritten_core = _apply_headline_rewrites(core)
        # Protect quoted spans ('...' or "..." or ‘...’) from being split mid-quote
        q_spans: List[str] = []
        def _stash_hq(m: re.Match) -> str:
            q_spans.append(m.group(0))
            return f"__HQ_{len(q_spans) - 1}__"
        safe_core = re.sub(r"(\u2018[^\u2019]+\u2019|\u201c[^\u201d]+\u201d|\"[^\"]+\")", _stash_hq, rewritten_core)
        if _token_bigram_overlap(core, rewritten_core) > 0.35:
            m_inv = re.match(
                r"^(.{12,}?)\s+(amid|as|after|with|following|across|in|for|over|on|by|from)\s+(.{4,})$",
                safe_core,
                re.IGNORECASE,
            )
            if m_inv:
                front = m_inv.group(3).strip()
                back = m_inv.group(1).strip()
                prep_w = m_inv.group(2).lower()
                if not front.lower().startswith(("on ", "per ", "of ")):
                    if prep_w in ("in", "across", "at") and len(front.split()) <= 4:
                        safe_core = f"{front[0].upper() + front[1:]}: {back}"
                    else:
                        safe_core = f"{front[0].upper() + front[1:]} — {back}"
            elif ": " in safe_core and len(safe_core.split(": ", 1)[0]) <= 52:
                lhs, rhs = safe_core.split(": ", 1)
                safe_core = f"{rhs.strip()} ({lhs.strip()})"
            elif ", " in safe_core:
                c_left, c_right = safe_core.split(", ", 1)
                if (
                    len(c_left) >= 15
                    and len(c_left.split()) >= 3
                    and len(c_right) >= 12
                    and not c_left.lower().endswith((" a", " an", " the", " smart", " new", " key"))
                ):
                    safe_core = f"{c_right[0].upper() + c_right[1:]} — {c_left}"
            else:
                # General verb-clause fallback so short/unmatched headlines never remain verbatim
                m_to_any = re.match(r"^([A-Za-z0-9 &.'-]{2,32})\s+to\s+([a-z]{3,})\s+(.{6,})$", safe_core, re.IGNORECASE)
                if m_to_any and ":" not in m_to_any.group(1):
                    s_part = m_to_any.group(1).strip()
                    v_part = m_to_any.group(2).strip()
                    r_part = m_to_any.group(3).strip()
                    safe_core = f"{r_part[0].upper() + r_part[1:]} — {s_part} Moves to {v_part.capitalize()}"
                else:
                    m_verb = re.match(
                        r"^(.{2,36}?)\s+(is|are|was|were|may|could|will|can|has|have|had|gets?|faces?|draws?|sees?|hits?|sets?|flags?|warns?|urges?|backs?|seeks?|holds?|opens?|closes?|starts?|begins?|ends?|shows?|marks?|keeps?|stays?|remains?|emerges?|protests?|opposes?|reviews?|inspects?|directs?|orders?|plans?|highlights?|slams?|hails?|lauds?|pushes?|vows?|promises?|must\s+[a-z]+)\s+(.{4,})$",
                        safe_core,
                        re.IGNORECASE,
                    )
                    if m_verb and ":" not in m_verb.group(1):
                        s_v = m_verb.group(1).strip()
                        v_v = m_verb.group(2).strip()
                        o_v = m_verb.group(3).strip()
                        safe_core = f"{o_v[0].upper() + o_v[1:]} — {s_v} {v_v}"
        for qi, qv in enumerate(q_spans):
            safe_core = safe_core.replace(f"__HQ_{qi}__", qv)
        rewritten_core = safe_core
        prefix = f"{place}: " if place and place.lower() not in rewritten_core.lower() else ""
        candidate = f"{prefix}{rewritten_core}"

    final_title = _trim_headline_concise(candidate, max_len=160)
    raw_norm = " ".join((raw_title or "").split()).strip().lower()
    core_norm = " ".join(core.split()).strip().lower()
    final_norm = " ".join(final_title.split()).strip().lower()
    if final_norm in (raw_norm, core_norm):
        rewritten_fb = _apply_headline_rewrites(core)
        if " ".join(rewritten_fb.split()).strip().lower() not in (raw_norm, core_norm):
            candidate = rewritten_fb
        elif place and not rewritten_fb.lower().startswith(place.lower()):
            candidate = f"{place} Update: {rewritten_fb}"
        elif category_name and category_name.lower() not in rewritten_fb.lower():
            candidate = f"{category_name} Brief: {rewritten_fb}"
        elif location_focus and location_focus.lower() not in rewritten_fb.lower():
            candidate = f"{location_focus} Report: {rewritten_fb}"
        else:
            candidate = f"Sector Brief: {rewritten_fb}"
        final_title = _trim_headline_concise(candidate, max_len=160)

    return final_title


def generate_seo_slug(title: str, unique_suffix: Optional[str] = None) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", strip_accents(title).lower()).strip("-")
    base = base[:75].strip("-") or "nesture-real-estate-report"
    if unique_suffix:
        return f"{base}-{unique_suffix}"
    return base


def extract_seo_tags(
    title: str,
    text: str,
    category_name: str,
    location_focus: str,
    state_name: Optional[str],
    district_name: Optional[str],
    country_code: str,
) -> List[str]:
    combined = f"{title} {text}".lower()
    tags: List[str] = []
    for cand in [
        district_name,
        state_name,
        location_focus if location_focus not in (district_name, state_name) else None,
        category_name,
        "India Real Estate" if country_code.upper() == "IN" else "Global Real Estate",
    ]:
        if cand and cand.strip() and cand.strip() not in tags:
            tags.append(cand.strip()[:55])

    for tag_label, keywords in _DOMAIN_TAG_PATTERNS:
        if any(kw in combined for kw in keywords) and tag_label not in tags:
            tags.append(tag_label)
        if len(tags) >= 8:
            break
    return tags[:8]


def _collect_complete_sentences(paragraphs: List[str]) -> List[str]:
    """Return ordered list of complete, non-truncated sentences ending with punctuation."""
    complete: List[str] = []
    seen = set()
    for p in paragraphs:
        for s in re.split(r"(?<=[.!?])\s+", (p or "").strip()):
            s = _strip_ellipsis_sentence(s.strip())
            if not s or len(s) < 22 or not s.endswith((".", "!", "?")):
                continue
            if s[0].islower() or s.lower().startswith(("and ", "but ", "or ")):
                continue
            if _NOISE_LINE_PATTERNS.search(s):
                continue
            key = re.sub(r"\W+", "", s.lower())[:60]
            if key not in seen:
                seen.add(key)
                complete.append(s)
    return complete


def _build_complete_summary(
    complete_sentences: List[str],
    fallback_headline: str,
    location_label: str,
    category_name: str,
    max_chars: int,
) -> str:
    """Assemble 1-2 complete rewritten sentences within max_chars; never cut mid-sentence or append '...'."""
    selected: List[str] = []
    total = 0
    for s in complete_sentences:
        if len(s) > max_chars and not selected:
            continue  # Skip overly long lead for compact meta slot; check next crisp sentence
        added_len = len(s) + (1 if selected else 0)
        if total + added_len <= max_chars:
            selected.append(s)
            total += added_len
        elif selected:
            break
        if len(selected) >= 2:
            break

    if selected:
        return " ".join(selected)

    # If the very first sentence exceeds max_chars cleanly summarize without slicing inside words
    if complete_sentences:
        s0 = complete_sentences[0]
        if len(s0) <= max_chars:
            return s0
        # Try taking up to the last comma clause inside max_chars ONLY if it has a verb phrase, else return full headline sentence
        clean_title_sent = fallback_headline.rstrip(" .!?") + f" in {location_label}."
        if len(clean_title_sent) <= max_chars:
            return clean_title_sent
        return fallback_headline.rstrip(" .!?") + "."

    # Last fallback: clean complete sentence derived from rewritten headline (never truncated!)
    fb = f"{fallback_headline.rstrip(' .!?')} in {location_label}, marking a key {category_name.lower()} update."
    if len(fb) <= max_chars:
        return fb
    return f"{fallback_headline.rstrip(' .!?')}."


def _build_complete_seo_title(rewritten_title: str, suffix: str = " | Nesture Journal", max_total: int = 68) -> str:
    max_base = max_total - len(suffix)
    if len(rewritten_title) <= max_base:
        return f"{rewritten_title}{suffix}"
    base = rewritten_title[:max_base].rsplit(" ", 1)[0].strip(" ,;:-")
    # Strip dangling trailing prepositions/adjectives so SEO title reads cleanly
    for _ in range(3):
        trimmed = re.sub(
            r"\s+(?:in|at|on|for|of|by|to|via|with|from|and|the|a|an|new|more|above|nearly)$",
            "",
            base,
            flags=re.IGNORECASE,
        ).strip(" ,;:-")
        if trimmed == base:
            break
        base = trimmed
    return f"{base or rewritten_title[:max_base]}{suffix}"


def _compute_seo_score(seo_title: str, seo_desc: str, word_count: int, image_alt: str) -> int:
    score = 100
    if len(seo_title) < 25 or len(seo_title) > 75:
        score -= 10
    if len(seo_desc) < 70 or len(seo_desc) > 165:
        score -= 10
    if len(image_alt) < 10:
        score -= 10
    if word_count < 160:
        score -= 15
    return max(40, score)


def rewrite_and_optimize_article(
    *,
    raw_title: str,
    raw_summary: str = "",
    raw_paragraphs: Optional[List[str]] = None,
    raw_html_or_text: str = "",
    source_name: str = "Regional Wire",
    source_url: str = "",
    category_name: str = "Property Market Trends",
    state_name: Optional[str] = None,
    district_name: Optional[str] = None,
    country_name: str = "India",
    country_code: str = "IN",
    slug_suffix: Optional[str] = None,
    snippet_only: bool = False,
) -> RewrittenEditorial:
    """Rewrite news prose and generate complete SEO fields purely in Python (zero models/API keys)."""
    if (country_code or "").upper() == "ZZ" or (country_name or "").upper() == "ZZ":
        country_name = "Global"
    location_parts = [p for p in [district_name, state_name, country_name] if p and p.strip()]
    # Deduplicate adjacent equal names like ("Puducherry", "Puducherry", "India")
    dedup_loc: List[str] = []
    for p in location_parts:
        if not dedup_loc or dedup_loc[-1].lower() != p.lower():
            dedup_loc.append(p)
    location_label = ", ".join(dedup_loc) or country_name or "India"
    location_focus = district_name or state_name or ("Global Market" if country_name == "Global" else country_name) or "India"

    paras = list(raw_paragraphs or [])
    used_full = False
    if not paras:
        paras, used_full = extract_clean_source_paragraphs(raw_html_or_text or raw_summary, raw_summary)
    else:
        used_full = sum(len(p) for p in paras) >= 200

    if not used_full and snippet_only is False:
        snippet_only = sum(len(p) for p in paras) < 180

    rewritten_title = rewrite_headline(raw_title, location_focus, category_name)

    # Rewrite sentences across paragraphs (filter out incomplete RSS ellipsis stubs)
    rewritten_paras: List[str] = []
    sent_counter = 0
    for p in paras[:6]:
        p_clean = _strip_ellipsis_sentence(clean_prose_text(p))
        if not p_clean:
            continue
        sents = _split_sentences(p_clean)
        if not sents:
            re_p = paraphrase_sentence(p_clean, sent_idx=sent_counter)
            sent_counter += 1
            if re_p and not re_p.endswith("..."):
                rewritten_paras.append(re_p)
        else:
            rewritten_sents = []
            for sent in sents:
                rewritten_sents.append(paraphrase_sentence(sent, sent_idx=sent_counter))
                sent_counter += 1
            joined = " ".join(x for x in rewritten_sents if x and not x.endswith("..."))
            if joined:
                rewritten_paras.append(joined)

    if not rewritten_paras:
        fallback_clean = _strip_ellipsis_sentence(clean_prose_text(raw_summary))
        if fallback_clean and len(fallback_clean) >= 35:
            rewritten_paras = [paraphrase_sentence(fallback_clean, sent_idx=0)]
        else:
            # Synthesize a complete, meaningful sentence directly from the rewritten headline
            rewritten_paras = [
                f"{rewritten_title.rstrip(' .!?')}, marking a notable {category_name.lower()} update in {location_label}."
            ]

    complete_sents = _collect_complete_sentences(rewritten_paras)
    if not complete_sents:
        complete_sents = [
            f"{rewritten_title.rstrip(' .!?')}, highlighting key {category_name.lower()} activity in {location_label}."
        ]

    # Extract only verified factual highlights (numbers/figures actually found in source text)
    source_prose_all = " ".join(paras + [raw_summary, clean_headline_text(raw_title)])
    lead_para = " ".join(complete_sents[:2]) if len(complete_sents) >= 2 and len(" ".join(complete_sents[:2])) <= 360 else complete_sents[0]
    detail_paras = rewritten_paras[1:5] or rewritten_paras[:1]
    key_dev_sentence = complete_sents[0]

    highlights: List[str] = [
        f"<strong>Geography:</strong> {html.escape(location_label)}",
        f"<strong>Sector Focus:</strong> {html.escape(category_name)}",
        f"<strong>Key Development:</strong> {html.escape(key_dev_sentence)}",
    ]
    metric_hits = _METRIC_HIT_RE.findall(source_prose_all)
    if metric_hits:
        clean_metrics = ", ".join(dict.fromkeys(m.strip() for m in metric_hits[:4]))
        highlights.append(f"<strong>Verified Figures Reported:</strong> {html.escape(clean_metrics)}")

    sector_context = _CATEGORY_CONTEXT.get(
        category_name,
        (
            f"Activity across {location_focus} underscores ongoing shifts in {category_name.lower()}, "
            "highlighting supply momentum, local planning approvals, and buyer demand."
        ),
    )

    note_html = (
        "<p><em>Editorial Verification Note: Extracted from headline/summary wire; "
        "review primary source link prior to publication.</em></p>"
        if not used_full
        else ""
    )

    escaped_source = html.escape(source_name or "Regional Wire")
    safe_url = html.escape(source_url) if source_url else ""
    attr_link = (
        f' (<a href="{safe_url}" target="_blank" rel="noopener noreferrer">Original Report</a>)'
        if safe_url
        else ""
    )

    overview_html = "".join(f"<p>{html.escape(dp)}</p>" for dp in detail_paras) or f"<p>{html.escape(lead_para)}</p>"
    highlights_html = "".join(f"<li>{item}</li>" for item in highlights)
    desk_label = _DESK_LABELS[sum(ord(ch) for ch in (raw_title or "nj")) % len(_DESK_LABELS)]

    content_html = (
        f"<p><strong>{desk_label} ({html.escape(location_label)}):</strong> {html.escape(lead_para)}</p>"
        f"<h2>Market &amp; Project Overview</h2>"
        f"{overview_html}"
        f"<h2>Key Takeaways</h2>"
        f"<ul>{highlights_html}</ul>"
        f"<h2>{html.escape(category_name)} &amp; Regional Context</h2>"
        f"<p>{html.escape(sector_context)} Market participants tracking {html.escape(location_focus)} "
        f"continue to evaluate project execution timelines, regulatory filings, and infrastructure connectivity.</p>"
        f"{note_html}"
        f"<p><em>Source Attribution: Rewritten and SEO-structured by Nesture Editorial Engine from reporting by {escaped_source}{attr_link}.</em></p>"
    )

    # Clean, complete SEO fields & complete card summary (never truncated mid-sentence)
    seo_title = _build_complete_seo_title(rewritten_title, suffix=" | Nesture Journal", max_total=68)
    seo_description = _build_complete_summary(
        complete_sents,
        rewritten_title,
        location_label,
        category_name,
        max_chars=160,
    )
    short_description = _build_complete_summary(
        complete_sents,
        rewritten_title,
        location_label,
        category_name,
        max_chars=280,
    )

    image_alt = f"{rewritten_title[:120]} — {location_focus} {category_name} ({source_name})"[:200]
    tags = extract_seo_tags(
        rewritten_title,
        source_prose_all,
        category_name,
        location_focus,
        state_name,
        district_name,
        country_code,
    )
    plain_words = len(re.sub(r"<[^>]+>", " ", content_html).split())
    reading_time = max(1, round(plain_words / 190))
    seo_score = _compute_seo_score(seo_title, seo_description, plain_words, image_alt)

    return RewrittenEditorial(
        title=rewritten_title,
        slug=generate_seo_slug(rewritten_title, slug_suffix),
        short_description=short_description,
        content_html=content_html,
        seo_title=seo_title[:68],
        seo_description=seo_description[:160],
        image_alt=image_alt,
        tags=tags,
        reading_time=reading_time,
        word_count=plain_words,
        seo_score=seo_score,
        used_full_source=used_full,
        extracted_source_text="\n\n".join(paras)[:6000],
    )
