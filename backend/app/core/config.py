from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./devlens.db"
    GROQ_API_KEY: Optional[str] = None
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    FRONTEND_URL: str = "http://localhost:5173"
    GITHUB_API_BASE: str = "https://api.github.com"

    class Config:
        env_file = ".env"

settings = Settings()
