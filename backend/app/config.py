from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Loan Management API"
    debug: bool = False
    database_url: str = "sqlite:///./loan.db"

    # Security
    secret_key: str  # no default: the app refuses to start without one
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # Where the frontend lives (CORS, and links in emails)
    frontend_url: str = "http://localhost:5173"

    # Email (optional). Without smtp_host, emails are printed in the terminal in DEBUG mode.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "no-reply@example.com"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()