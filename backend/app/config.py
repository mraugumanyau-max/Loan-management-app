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

    # Tell pydantic-settings where to read the values from
    model_config = SettingsConfigDict(env_file=".env")


# Create one settings object that the whole app imports
settings = Settings()