"""
NEPSE AI Signals API - Main entry point.
Routes are imported from the routes module for clean organization.
"""

import threading
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.sessions import SessionMiddleware

from app.config import settings
from app.logging_config import setup_logging, get_logger
from app.middleware import RequestIDMiddleware
from app.rate_limit import limiter
from app.api.routes import (
    auth_router,
    health_router,
    holdings_router,
    market_router,
    paper_router,
    agents_router,
    performance_router,
    positions_router,
    signals_router,
    chart_router,
    status_router,
    stocks_router,
    watchlist_router,
)
from app.db import engine
from app.market.history_db import HistoryDB
from app.market.live import LiveSource
from app.market.service import MarketService
from app.repositories.evaluation_repository import EvaluationRepository
from app.repositories.model_repository import ModelRepository
from app.repositories.sector_repository import SectorRepository
from app.repositories.stock_repository import StockRepository
from app.api.routes.company import router as company_router
from app.api.routes.sitemap import router as sitemap_router
from app.api.routes.price_range import router as price_range_router
from app.services.exit_rules import ExitRulesService
from app.cache import ResponseCache
from app.services.paper_trading_service import PaperTradingService
from app.services.price_feed import PriceFeed
from app.services.signal_service import SignalService

# ─── Setup logging ──────────────────────────────────────────
setup_logging()
logger = get_logger(__name__)

logger.info(f"Starting NEPSE AI Signals API v{settings.api_version}")
logger.info(f"Environment: {settings.env}")
logger.info(f"Debug: {settings.debug}")


def _warm_signals(signal_service: SignalService) -> None:
    started = time.perf_counter()
    try:
        signal_service.warm(families=(None, "xgboost", "random_forest"))
        logger.info("Signal cache warmed in %.1fs", time.perf_counter() - started)
    except Exception as e:  # warm-up is an optimisation; requests still compute on demand
        logger.error("Signal warm-up failed: %s", e)


def _reload_when_data_changes(
    stocks: StockRepository,
    models: ModelRepository,
    evaluation: EvaluationRepository,
    signals: SignalService,
    stop: threading.Event,
    interval: float = 60.0,
) -> None:
    """Pick up a finished pipeline run without restarting the API."""
    seen = stocks.data_version()
    pending = None
    while not stop.wait(interval):
        current = stocks.data_version()
        if current is None or current == seen:
            pending = None
            continue
        # Wait for one quiet interval so a file that is still being written is left alone.
        if current != pending:
            pending = current
            continue
        try:
            models.reload()
            stocks.load()
            evaluation.load()
            seen, pending = current, None
            logger.info("Reloaded data and models after a pipeline run")
            _warm_signals(signals)
        except Exception as e:
            logger.error("Data reload failed: %s", e)


# ─── Lifespan (replaces deprecated on_event) ───────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load repositories/services once at startup and expose them via app.state."""
    model_repository = ModelRepository(
        model_dir=settings.model_dir,
        data_processed_dir=settings.data_processed_dir,
        default_family=settings.model_family,
    )
    model_repository.load()

    stock_repository = StockRepository(
        features_path=settings.data_processed_dir / "all_stocks_features.parquet"
    )
    stock_repository.load()

    sector_repository = SectorRepository(reference_data_dir=settings.reference_data_dir)
    sector_repository.load()

    evaluation_repository = EvaluationRepository(
        data_processed_dir=settings.data_processed_dir,
        project_root=settings.project_root,
    )
    evaluation_repository.load()

    # Schema is owned by Alembic migrations now (see alembic/versions/) —
    # run `alembic upgrade head` after pulling changes rather than relying
    # on the app to create/alter tables at startup.
    if engine is not None:
        with engine.connect():
            pass
        logger.info("Database connection OK")
    else:
        logger.warning("DATABASE_URL not set — accounts/watchlist/holdings endpoints will fail")

    if stock_repository.features_df is not None:
        buy_bundle = model_repository.get_buy_bundle()
        if buy_bundle and buy_bundle.get("features"):
            missing = set(buy_bundle["features"]) - set(stock_repository.features_df.columns)
            if missing:
                logger.error("Model expects features missing from parquet data: %s", sorted(missing))

        relative_bundle = model_repository.get_relative_bundle()
        if relative_bundle and relative_bundle.get("features"):
            missing = set(relative_bundle["features"]) - set(stock_repository.features_df.columns)
            if missing:
                logger.error("Relative Strength model expects features missing from parquet data: %s", sorted(missing))

    app.state.model_repository = model_repository
    app.state.stock_repository = stock_repository
    app.state.sector_repository = sector_repository
    app.state.evaluation_repository = evaluation_repository
    app.state.signal_service = SignalService(model_repository, stock_repository)
    app.state.exit_rules_service = ExitRulesService(
        exit_days=10,
        stop_loss_pct=5.0,
        min_buy_conf=0.45,
    )
    market_options = {"source": LiveSource(settings.nepse_api_url)} if settings.nepse_api_url else {}
    app.state.market_service = MarketService(settings.reference_data_dir / "fundamentals.csv", **market_options)
    app.state.history_db = None
    if settings.timescale_url:
        try:
            app.state.history_db = HistoryDB(settings.timescale_url)
        except Exception as exc:
            logger.error("History database unreachable, charts use daily bars only: %s", type(exc).__name__)
    app.state.response_cache = ResponseCache(settings.redis_url)
    logger.info("Response cache backend: %s", app.state.response_cache.backend)
    app.state.price_feed = PriceFeed(
        stock_repository, nepse_api_url=settings.nepse_api_url, shared_cache=app.state.response_cache
    )
    app.state.paper_trading_service = PaperTradingService(
        app.state.price_feed, is_liquid=app.state.signal_service.is_liquid_enough
    )
    logger.info("Paper trading quotes: %s", "live + EOD fallback" if settings.nepse_api_url else "EOD only")

    warmup = None
    if model_repository.is_ready() and stock_repository.is_ready():
        logger.info("✓ All data loaded successfully")
        # Score every symbol for every model family in the background, so the
        # first dashboard request doesn't pay for model loading + inference.
        warmup = threading.Thread(
            target=_warm_signals, args=(app.state.signal_service,), name="signal-warmup", daemon=True
        )
        warmup.start()
    else:
        logger.warning("⚠ Some data failed to load (degraded mode)")

    stop_reloader = threading.Event()
    reloader = threading.Thread(
        target=_reload_when_data_changes,
        args=(stock_repository, model_repository, evaluation_repository, app.state.signal_service, stop_reloader),
        name="data-reload",
        daemon=True,
    )
    reloader.start()
    yield
    stop_reloader.set()
    # A thread still inside model code when Python exits aborts the whole process.
    for thread in (warmup, reloader):
        if thread:
            thread.join(timeout=30)


# ─── Create FastAPI app ─────────────────────────────────────
app = FastAPI(
    title=settings.api_title,
    version=settings.api_version,
    debug=settings.debug,
    lifespan=lifespan,
)

# ─── Add CORS middleware ───────────────────────────────────
logger.info(f"CORS origins: {settings.cors_origins}")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)
app.add_middleware(RequestIDMiddleware)
# Chart and list payloads are 30-75 KB of repetitive JSON; gzip cuts them ~5-8x.
app.add_middleware(GZipMiddleware, minimum_size=1024)
# Required by Authlib's Starlette OAuth client to store transient state/nonce
# during the Google login redirect round-trip.
app.add_middleware(SessionMiddleware, secret_key=settings.secret_key)

# ─── Rate limiting (brute-force protection on auth) ────────
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# ─── Register routers ──────────────────────────────────────
app.include_router(health_router)
app.include_router(stocks_router)
app.include_router(market_router)
app.include_router(chart_router)
app.include_router(status_router)
app.include_router(price_range_router)
app.include_router(company_router)
app.include_router(sitemap_router)
app.include_router(signals_router)
app.include_router(positions_router)
app.include_router(performance_router)
app.include_router(auth_router)
app.include_router(watchlist_router)
app.include_router(holdings_router)
app.include_router(paper_router)
app.include_router(agents_router)

logger.info("API ready")
