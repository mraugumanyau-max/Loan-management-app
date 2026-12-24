from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Loan Management API"
    debug: bool = False
    database_url: str = "sqlite:///./loan.db"

    # Used to sign login tokens. There is NO default on purpose:
    # if .env doesn't have SECRET_KEY, the app refuses to start.
    secret_key: str
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # NEW: the address of the React app that is allowed to call this API
    frontend_url: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()