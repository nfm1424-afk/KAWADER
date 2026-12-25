"""
Text preprocessing: lowercase, special-character removal, tokenisation,
lemmatisation and stopword removal. Used before embedding generation.
Uses spaCy for lemmatisation when available, otherwise a light rule-based fallback.
"""
import re
import logging

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

logger = logging.getLogger(__name__)

STOPWORDS = set(ENGLISH_STOP_WORDS) | {'curriculum', 'vitae', 'resume', 'cv', 'references', 'available'}

_nlp = None


def _get_nlp():
    global _nlp
    if _nlp is None:
        try:
            import spacy
            _nlp = spacy.load('en_core_web_sm', disable=['ner', 'parser'])
        except Exception as e:
            logger.info(f'spaCy lemmatiser unavailable, using rule-based fallback: {e}')
            _nlp = False
    return _nlp or None


def _simple_lemma(token: str) -> str:
    for suffix, repl in (('ies', 'y'), ('ing', ''), ('ed', ''), ('es', ''), ('s', '')):
        if token.endswith(suffix) and len(token) - len(suffix) >= 3:
            return token[:-len(suffix)] + repl
    return token


def preprocess_text(text: str) -> str:
    """Return a clean string of lemmatised, stopword-free lowercase tokens."""
    text = re.sub(r'[^a-z0-9+#.\s/]', ' ', text.lower())
    text = re.sub(r'(?<!\w)[.]+|[.]+(?!\w)', ' ', text)
    nlp = _get_nlp()
    if nlp is not None:
        tokens = [t.lemma_.lower() for t in nlp(text[:100000]) if not t.is_space]
    else:
        tokens = [_simple_lemma(t) for t in text.split()]
    return ' '.join(t for t in tokens if t and t not in STOPWORDS and len(t) > 1)
