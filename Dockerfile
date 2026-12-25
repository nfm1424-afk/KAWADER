# One image for the whole project: stage 1 builds the website (React), stage 2 runs the Flask
# API with waitress, which also serves the built website on port 8081.
# Easiest way to run it: docker compose up --build (see docker-compose.yml).

# ---------- Stage 1: build the website ----------
FROM node:24-slim AS web
WORKDIR /src
RUN npm install -g pnpm@12.6.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY frontend ./frontend
RUN pnpm install --frozen-lockfile --filter @workspace/kawader-web...
RUN pnpm --filter @workspace/kawader-web run build

# ---------- Stage 2: the server ----------
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH=/opt/venv/bin:$PATH \
    HF_HOME=/data/huggingface \
    UPLOAD_DIR=/data/uploads \
    STATIC_DIR=/app/web
RUN pip install --no-cache-dir uv
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev
COPY apps ./apps
COPY flask_backend ./flask_backend
COPY --from=web /src/frontend/dist /app/web
RUN mkdir -p /data/uploads /data/huggingface
EXPOSE 8081
# Tables are created on startup. The first start downloads the SBERT model (kept in the /data volume).
CMD ["python", "-m", "waitress", "--host=0.0.0.0", "--port=8081", "--threads=4", "--call", "flask_backend:create_app"]
