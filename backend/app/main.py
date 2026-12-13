from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import admin, auth, catalog, health, orders, payments, site
from app.bootstrap import init_database
from app.core.config import get_settings
from app.core.errors import AppError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Bird Electronics API",
        summary="Storefront API for catalog, accounts, checkout, and admin.",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(catalog.router)
    app.include_router(orders.router)
    app.include_router(payments.router)
    app.include_router(admin.router)
    app.include_router(site.router)

    @app.middleware("http")
    async def private_cache(request: Request, call_next):
        response = await call_next(request)
        path = request.url.path
        if path.startswith(("/api/auth", "/api/orders", "/api/admin", "/api/payments")):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(AppError)
    async def app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse({"error": exc.message}, status_code=exc.status_code, headers={"Cache-Control": "no-store"})

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        message = "Check the request body."
        errors = exc.errors()
        if errors:
            raw = str(errors[0].get("msg") or "")
            message = raw.removeprefix("Value error, ") or message
        return JSONResponse({"error": message}, status_code=400, headers={"Cache-Control": "no-store"})

    return app


app = create_app()
