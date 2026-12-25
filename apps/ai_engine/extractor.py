"""
CV Text Extraction and NLP Information Extractor.
Uses pdfplumber (PDF) / python-docx (DOCX) for parsing and spaCy for entity recognition.
Skills come from a fine-tuned spaCy NER model when one is installed
(apps/ai_engine/models/skill_ner), otherwise from dictionary matching.
All skills are normalised to a canonical form (see normalizer.py).
"""
import re
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

# Comprehensive skills database for matching
KNOWN_SKILLS = [
    # Programming Languages
    'python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'c', 'ruby',
    'go', 'rust', 'swift', 'kotlin', 'php', 'r', 'matlab', 'scala', 'perl',
    'dart', 'elixir', 'haskell', 'lua', 'bash', 'shell', 'powershell',
    # Web Frameworks
    'django', 'flask', 'fastapi', 'react', 'vue', 'angular', 'svelte',
    'next.js', 'nextjs', 'nuxt', 'express', 'spring', 'laravel', 'rails',
    'asp.net', 'node.js', 'nodejs', 'bootstrap', 'tailwind', 'jquery',
    # Databases
    'sql', 'mysql', 'postgresql', 'postgres', 'sqlite', 'mongodb', 'redis',
    'elasticsearch', 'cassandra', 'dynamodb', 'oracle', 'mssql', 'mariadb',
    'firebase', 'supabase', 'neo4j', 'influxdb',
    # Cloud & DevOps
    'aws', 'azure', 'gcp', 'google cloud', 'docker', 'kubernetes', 'k8s',
    'terraform', 'ansible', 'jenkins', 'ci/cd', 'github actions', 'gitlab',
    'linux', 'unix', 'nginx', 'apache', 'heroku', 'vercel', 'netlify',
    # AI / ML / Data
    'machine learning', 'deep learning', 'nlp', 'computer vision', 'tensorflow',
    'pytorch', 'keras', 'scikit-learn', 'pandas', 'numpy', 'matplotlib',
    'seaborn', 'opencv', 'huggingface', 'transformers', 'langchain', 'openai',
    'data science', 'data analysis', 'big data', 'spark', 'hadoop', 'tableau',
    'power bi', 'excel', 'statistics', 'neural network', 'llm',
    # Mobile
    'android', 'ios', 'react native', 'flutter', 'xamarin', 'ionic',
    # Tools & Methods
    'git', 'github', 'gitlab', 'bitbucket', 'jira', 'confluence', 'trello',
    'agile', 'scrum', 'kanban', 'tdd', 'rest api', 'graphql', 'microservices',
    'oauth', 'jwt', 'websockets', 'grpc', 'kafka', 'rabbitmq', 'celery',
    # Design
    'figma', 'photoshop', 'illustrator', 'ui/ux', 'ux design', 'wireframing',
    # Other
    'project management', 'leadership', 'communication', 'teamwork',
    'problem solving', 'critical thinking', 'time management',
    'cybersecurity', 'networking', 'blockchain', 'solidity',
]


def extract_text_from_pdf(file_path: str) -> str:
    """Extract raw text from a PDF file using pdfplumber."""
    try:
        import pdfplumber
        text = ""
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
        return text.strip()
    except Exception as e:
        logger.error(f"PDF extraction error: {e}")
        return ""


def extract_text_from_docx(file_path: str) -> str:
    """Extract raw text from a DOCX file using python-docx (paragraphs and tables)."""
    try:
        import docx
        document = docx.Document(file_path)
        parts = [p.text for p in document.paragraphs]
        for table in document.tables:
            for row in table.rows:
                parts.extend(cell.text for cell in row.cells)
        return "\n".join(p for p in parts if p.strip()).strip()
    except Exception as e:
        logger.error(f"DOCX extraction error: {e}")
        return ""


def extract_text(file_path: str) -> str:
    """Extract raw text from a PDF or DOCX file, chosen by extension."""
    if str(file_path).lower().endswith('.docx'):
        return extract_text_from_docx(file_path)
    return extract_text_from_pdf(file_path)


def extract_email(text: str) -> str:
    """Extract email address from text using regex."""
    pattern = r'[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}'
    matches = re.findall(pattern, text)
    return matches[0] if matches else ""


_PHONE_RE = re.compile(r'(?<![\w+])\+?\d[\d\s().\-]{7,}\d')
_YEAR_RANGE_RE = re.compile(r'^(?:19|20)\d{2}\D+(?:19|20)\d{2}$')


def extract_phone(text: str) -> str:
    """First phone-like number near the top of the CV (9-15 digits, not a year range)."""
    for match in _PHONE_RE.finditer(text[:2500]):
        candidate = match.group(0).strip()
        digits = re.sub(r'\D', '', candidate)
        if 9 <= len(digits) <= 15 and not _YEAR_RANGE_RE.match(candidate):
            return candidate
    return ""


_name_nlp = None


def _get_name_nlp():
    """Load the spaCy model once (loading it for every CV cost ~0.3 s)."""
    global _name_nlp
    if _name_nlp is None:
        import spacy
        _name_nlp = spacy.load('en_core_web_sm', disable=['lemmatizer', 'parser'])
    return _name_nlp


def extract_name(text: str) -> str:
    """
    Extract candidate name using spaCy NER.
    Falls back to first non-empty line heuristic.
    """
    try:
        nlp = _get_name_nlp()
        # Only process first 500 chars for speed
        doc = nlp(text[:500])
        for ent in doc.ents:
            if ent.label_ == 'PERSON':
                return ent.text.strip()
    except Exception as e:
        logger.warning(f"spaCy name extraction failed: {e}")

    # Fallback: first non-empty, non-email, short line
    for line in text.split('\n')[:10]:
        line = line.strip()
        if (
            line
            and len(line.split()) <= 5
            and '@' not in line
            and not line.replace('.', '').replace(' ', '').isdigit()
            and len(line) > 2
        ):
            return line
    return "Unknown"


# Short synonym keys that are common English words / abbreviations: never scanned in
# free text (they would match "rest", "5 pm", names...), only used to normalise NER spans.
_AMBIGUOUS_SYNONYMS = {'rest', 'pm', 'ann', 'node', 'dl', 'ts'}

NER_MODEL_DIR = Path(__file__).parent / 'models' / 'skill_ner'
_ner = None


def _get_skill_ner():
    """Load the fine-tuned skill NER model once, if it has been trained."""
    global _ner
    if _ner is None:
        _ner = False
        if NER_MODEL_DIR.exists():
            try:
                import spacy
                _ner = spacy.load(NER_MODEL_DIR)
            except Exception as e:
                logger.warning(f"Could not load skill NER model: {e}")
    return _ner or None


def _scan_terms() -> list:
    from apps.ai_engine.normalizer import load_synonyms
    synonyms = [k for k in load_synonyms() if k not in _AMBIGUOUS_SYNONYMS]
    return KNOWN_SKILLS + synonyms


def extract_skills(text: str) -> list:
    """
    Extract skills from CV text and return them in canonical (normalised) form.
    Uses the fine-tuned NER model when available, plus case-insensitive
    dictionary matching of known skills and their synonyms.
    """
    from apps.ai_engine.normalizer import normalize_skills

    raw = []
    ner = _get_skill_ner()
    if ner is not None:
        raw.extend(ent.text for ent in ner(text[:100000]).ents if ent.label_ == 'SKILL')

    text_lower = text.lower()
    for term in _scan_terms():
        # lookarounds instead of word boundaries so terms ending in + or # (c++, c#) match
        if re.search(r'(?<![\w+#])' + re.escape(term) + r'(?![\w+#])', text_lower):
            raw.append(term)
    return normalize_skills(raw)


def extract_gpa(text: str) -> float | None:
    """Extract GPA from CV text using regex patterns."""
    patterns = [
        r'gpa[:\s]+(\d+\.?\d*)',
        r'grade point average[:\s]+(\d+\.?\d*)',
        r'cumulative gpa[:\s]+(\d+\.?\d*)',
        r'(\d+\.\d+)\s*/\s*4\.0',
        r'(\d+\.\d+)\s*/\s*5\.0',
    ]
    for pattern in patterns:
        match = re.search(pattern, text.lower())
        if match:
            gpa = float(match.group(1))
            # Normalize to 4.0 scale if > 4.0
            if gpa > 4.0:
                gpa = round(gpa / 5.0 * 4.0, 2)
            return min(gpa, 4.0)
    return None


def extract_experience_years(text: str) -> int | None:
    """Extract years of experience from CV text."""
    patterns = [
        r'(\d+)\+?\s+years?\s+of\s+experience',
        r'(\d+)\+?\s+years?\s+experience',
        r'experience\s+of\s+(\d+)\+?\s+years?',
        r'(\d+)\+?\s+yrs?\s+experience',
    ]
    for pattern in patterns:
        match = re.search(pattern, text.lower())
        if match:
            return int(match.group(1))
    return None


def extract_cv_info(file_path: str) -> dict:
    """
    Full CV extraction pipeline.
    Returns a dict with: text, name, email, phone, skills, anonymized_text, gpa, experience_years.
    """
    text = extract_text(file_path)

    if not text:
        return {
            'text': '',
            'name': 'Unknown',
            'email': '',
            'phone': '',
            'skills': [],
            'anonymized_text': '',
            'gpa': None,
            'experience_years': None,
        }

    from apps.ai_engine.anonymizer import anonymize_text

    name = extract_name(text)
    return {
        'text': text,
        'name': name,
        'email': extract_email(text),
        'phone': extract_phone(text),
        'skills': extract_skills(text),
        # demographic fields removed — this is what the matcher scores
        'anonymized_text': anonymize_text(text, name),
        'gpa': extract_gpa(text),
        'experience_years': extract_experience_years(text),
    }
