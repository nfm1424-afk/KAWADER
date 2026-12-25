"""
Skill normalisation: synonym dictionary + Levenshtein typo correction.
Maps every spelling of a skill to one canonical form so sets can be compared exactly.
"""
import json
from functools import lru_cache
from pathlib import Path

_DATA_DIR = Path(__file__).parent / 'data'


@lru_cache(maxsize=1)
def load_synonyms() -> dict:
    with open(_DATA_DIR / 'skill_synonyms.json', encoding='utf-8') as f:
        return json.load(f)


def levenshtein(a: str, b: str) -> int:
    """Edit distance between two strings."""
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def normalize_skill(skill: str, vocabulary=None) -> str:
    """
    Return the canonical form of a skill.
    1) synonym lookup, 2) Levenshtein match against the vocabulary (typos), 3) unchanged.
    """
    s = ' '.join(skill.lower().strip().split())
    synonyms = load_synonyms()
    if s in synonyms:
        return synonyms[s]
    if vocabulary is None:
        from apps.ai_engine.extractor import KNOWN_SKILLS
        vocabulary = KNOWN_SKILLS
    if s in vocabulary:
        return s
    if len(s) >= 5:  # short strings are too ambiguous for fuzzy matching
        limit = 1 if len(s) < 9 else 2
        best = min(vocabulary, key=lambda v: levenshtein(s, v))
        if levenshtein(s, best) <= limit:
            return best
    return s


def normalize_skills(skills, vocabulary=None) -> list:
    """Normalise a list of skills, removing duplicates while keeping order."""
    seen, out = set(), []
    for skill in skills:
        canon = normalize_skill(skill, vocabulary)
        if canon and canon not in seen:
            seen.add(canon)
            out.append(canon)
    return out
