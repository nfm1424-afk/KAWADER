"""
Bias mitigation: strip demographic and identifying fields from CV text
before it is scored (name, e-mail, phone, URLs, gender, age/date of birth, address).
"""
import re

_PATTERNS = [
    r'[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}',             # e-mail
    r'(?:https?://|www\.)\S+',                                        # URLs (often contain the name)
    r'(?<!\w)\+?\d[\d\s().\-]{7,}\d',                                 # phone numbers
    r'(?im)^\s*(?:address|location|nationality|marital status|religion)\b.*$',
    r'(?im)^\s*(?:date of birth|dob|age|gender|sex)\b.*$',
    r'(?i)\b(?:mr|mrs|ms|miss)\.?(?=\s)',
    r'(?i)\b(?:male|female|he|she|his|her|him|himself|herself)\b',
]


def anonymize_text(text: str, name: str = '') -> str:
    """Remove demographic fields (and the candidate's name, if given) from text."""
    for pattern in _PATTERNS:
        text = re.sub(pattern, ' ', text)
    for part in name.split():
        if len(part) > 1:
            text = re.sub(r'(?i)\b' + re.escape(part) + r'\b', ' ', text)
    return re.sub(r'[ \t]+', ' ', text)
