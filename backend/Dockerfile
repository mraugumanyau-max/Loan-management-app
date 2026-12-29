# Start from a small official Python image
FROM python:3.14-slim

# Don't write .pyc files; print logs straight away
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /code

# Install the packages first (Docker caches this step, so rebuilds are faster)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Then copy the code
COPY . .

# Don't run as the all-powerful root user
RUN useradd --create-home appuser
USER appuser

EXPOSE 8000

# On start: bring the database up to date, then start the API (no --reload in production)
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers"]