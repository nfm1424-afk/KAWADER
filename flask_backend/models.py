"""Relational models (PostgreSQL): users, jobs and match results."""
from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def _now():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False)  # candidate | employer | admin
    company_name = db.Column(db.String(200), nullable=True)
    industry = db.Column(db.String(120), nullable=True)
    created_at = db.Column(db.DateTime, default=_now)


class Job(db.Model):
    __tablename__ = 'jobs'

    id = db.Column(db.Integer, primary_key=True)
    employer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    required_skills = db.Column(db.JSON, nullable=False, default=list)
    embedding = db.Column(db.JSON, nullable=True)  # 384-dim SBERT vector
    required_gpa = db.Column(db.Float, nullable=False, default=0.0)
    min_experience = db.Column(db.Integer, nullable=False, default=0)
    english_required = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, default=_now)


class Match(db.Model):
    __tablename__ = 'matches'

    id = db.Column(db.Integer, primary_key=True)
    job_id = db.Column(db.Integer, db.ForeignKey('jobs.id'), nullable=False, index=True)
    candidate_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    cv_id = db.Column(db.String(64), nullable=False)  # MongoDB document id
    final_score = db.Column(db.Float, nullable=False)
    skills_score = db.Column(db.Float, nullable=False)  # required-skill coverage, 0-1
    cosine_score = db.Column(db.Float, nullable=False)
    rank = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, default=_now)


class CV(db.Model):
    """CV text, skills and embedding (used when MongoDB is not configured)."""
    __tablename__ = 'cvs'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    file_path = db.Column(db.String(500), nullable=False)
    # Private CVs (uploaded by a company, or a public application) are only visible to that employer.
    owner_employer_id = db.Column(db.Integer, nullable=True, index=True)
    job_id = db.Column(db.Integer, nullable=True)  # job a private CV was uploaded/applied for
    public_token = db.Column(db.String(64), nullable=True, index=True)  # unguessable id for the result page
    name = db.Column(db.String(200), nullable=True)
    email = db.Column(db.String(255), nullable=True)
    phone = db.Column(db.String(50), nullable=True)
    raw_text = db.Column(db.Text, nullable=False)
    anonymized_text = db.Column(db.Text, nullable=False)
    cleaned_text = db.Column(db.Text, nullable=False)
    skills = db.Column(db.JSON, nullable=False, default=list)
    gpa = db.Column(db.Float, nullable=True)
    experience_years = db.Column(db.Integer, nullable=True)
    embedding = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime, default=_now)

    def as_dict(self) -> dict:
        return {
            'id': str(self.id), 'user_id': self.user_id, 'file_path': self.file_path,
            'owner_employer_id': self.owner_employer_id, 'job_id': self.job_id, 'public_token': self.public_token,
            'name': self.name, 'email': self.email, 'phone': self.phone,
            'raw_text': self.raw_text, 'anonymized_text': self.anonymized_text,
            'cleaned_text': self.cleaned_text, 'skills': self.skills, 'gpa': self.gpa,
            'experience_years': self.experience_years, 'embedding': self.embedding,
            'created_at': self.created_at,
        }
