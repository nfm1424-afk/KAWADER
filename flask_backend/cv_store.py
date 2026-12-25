"""
CV document store: raw/cleaned text, skills and embedding of every uploaded CV.

Default: the PostgreSQL `cvs` table (JSON columns), so only PostgreSQL is needed.
Optional: MongoDB, used when MONGO_URI is set (hybrid SQL + document storage).
Both stores expose the same interface and return plain dicts with an `id` string.

Visibility: CVs uploaded by registered job seekers are public (`owner_employer_id` is None); CVs uploaded
by a company, or submitted through the public "apply" form, are private to that employer.
"""
from flask import current_app

from .models import CV, db


def _visible(cv: dict, employer_id) -> bool:
    owner = cv.get('owner_employer_id')
    return owner is None or owner == employer_id


class SqlCvStore:
    def insert(self, user_id: int, file_path: str, fields: dict) -> str:
        cv = CV(user_id=user_id, file_path=file_path, **fields)
        db.session.add(cv)
        db.session.commit()
        return str(cv.id)

    def latest_for_user(self, user_id: int):
        cv = CV.query.filter_by(user_id=user_id).order_by(CV.created_at.desc(), CV.id.desc()).first()
        return cv.as_dict() if cv else None

    def latest_per_candidate(self, employer_id=None) -> list:
        """Latest CV of every candidate that this employer may see (public CVs + the employer's own)."""
        latest = {}
        for cv in CV.query.order_by(CV.created_at.desc(), CV.id.desc()):
            d = cv.as_dict()
            if _visible(d, employer_id):
                latest.setdefault(cv.user_id, d)
        return list(latest.values())

    def get(self, cv_id):
        try:
            cv = db.session.get(CV, int(cv_id))
        except (TypeError, ValueError):
            return None
        return cv.as_dict() if cv else None

    def get_by_token(self, token: str):
        cv = CV.query.filter_by(public_token=token).first() if token else None
        return cv.as_dict() if cv else None

    def delete(self, cv_id) -> None:
        cv = db.session.get(CV, int(cv_id))
        if cv:
            db.session.delete(cv)
            db.session.commit()

    def delete_for_job(self, job_id: int) -> None:
        CV.query.filter(CV.job_id == job_id, CV.owner_employer_id.isnot(None)).delete()
        db.session.commit()


class MongoCvStore:
    def __init__(self, database):
        self.cvs = database['cvs']

    @staticmethod
    def _clean(doc):
        if doc is None:
            return None
        doc = dict(doc)
        doc['id'] = str(doc.pop('_id'))
        doc.setdefault('owner_employer_id', None)
        doc.setdefault('job_id', None)
        doc.setdefault('public_token', None)
        return doc

    def insert(self, user_id: int, file_path: str, fields: dict) -> str:
        return str(self.cvs.insert_one({'user_id': user_id, 'file_path': file_path, **fields}).inserted_id)

    def latest_for_user(self, user_id: int):
        return self._clean(self.cvs.find_one({'user_id': user_id}, sort=[('created_at', -1)]))

    def latest_per_candidate(self, employer_id=None) -> list:
        latest = {}
        for doc in self.cvs.find().sort('created_at', -1):
            d = self._clean(doc)
            if _visible(d, employer_id):
                latest.setdefault(d['user_id'], d)
        return list(latest.values())

    def get(self, cv_id):
        from bson import ObjectId
        try:
            return self._clean(self.cvs.find_one({'_id': ObjectId(str(cv_id))}))
        except Exception:
            return None

    def get_by_token(self, token: str):
        return self._clean(self.cvs.find_one({'public_token': token})) if token else None

    def delete(self, cv_id) -> None:
        from bson import ObjectId
        self.cvs.delete_one({'_id': ObjectId(str(cv_id))})

    def delete_for_job(self, job_id: int) -> None:
        self.cvs.delete_many({'job_id': job_id, 'owner_employer_id': {'$ne': None}})


def get_store():
    return current_app.extensions['cv_store']
