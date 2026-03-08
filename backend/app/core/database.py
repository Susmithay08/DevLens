from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import Column, String, DateTime, Text, Integer, Float, Boolean
from datetime import datetime, timezone
import uuid
from app.core.config import settings


class Base(DeclarativeBase):
    pass


class Analysis(Base):
    __tablename__ = "analyses"
    id            = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    github_username = Column(String, nullable=False, index=True)
    status        = Column(String, default="pending")   # pending|fetching|analyzing|ready|error
    error_msg     = Column(Text, nullable=True)
    # Raw data (JSON)
    repos_json    = Column(Text, nullable=True)
    languages_json= Column(Text, nullable=True)
    commits_json  = Column(Text, nullable=True)
    # AI outputs (JSON / text)
    repo_scores_json    = Column(Text, nullable=True)
    tech_stack_json     = Column(Text, nullable=True)
    top_repos_json      = Column(Text, nullable=True)
    portfolio_bio       = Column(Text, nullable=True)
    commit_stats_json   = Column(Text, nullable=True)
    # Meta
    total_repos   = Column(Integer, nullable=True)
    total_stars   = Column(Integer, nullable=True)
    avatar_url    = Column(String, nullable=True)
    name          = Column(String, nullable=True)
    location      = Column(String, nullable=True)
    gh_bio        = Column(Text, nullable=True)
    followers     = Column(Integer, nullable=True)
    created_at    = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    finished_at   = Column(DateTime, nullable=True)


engine = create_async_engine(settings.DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
