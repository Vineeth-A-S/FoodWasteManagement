"""
Django settings for HarvestLoop API.

All environment-specific settings are read from environment variables and
optionally loaded from `api/.env` (without overriding already-set OS env vars
on hosting platforms such as Render, Railway, Fly.io, Docker, etc.).
"""
import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import urlparse

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load local .env if present (OS environment variables always take priority)
load_dotenv(BASE_DIR / ".env", override=False)


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def _env_list(name: str, default: str = "") -> list[str]:
    raw = os.getenv(name, default)
    return [item.strip() for item in raw.split(",") if item.strip()]


def _normalize_origin(url: str) -> str:
    url = url.strip().rstrip("/")
    if not url:
        return ""
    parsed = urlparse(url)
    if parsed.scheme and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"
    return url


# Core URLs
FRONTEND_URL = _normalize_origin(os.getenv("FRONTEND_URL", "http://localhost:5173"))
BACKEND_URL = _normalize_origin(os.getenv("BACKEND_URL", "http://127.0.0.1:8000"))

# Security
DEBUG = _env_bool("DJANGO_DEBUG", default=False)
SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    "dev-foodwaste-manage-secret-key-change-in-production" if DEBUG else "",
)
if not SECRET_KEY:
    raise ValueError("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is False.")

ALLOWED_HOSTS = _env_list(
    "DJANGO_ALLOWED_HOSTS",
    "localhost,127.0.0.1,0.0.0.0" if DEBUG else "",
)
if BACKEND_URL:
    backend_host = urlparse(BACKEND_URL).hostname
    if backend_host and backend_host not in ALLOWED_HOSTS and "*" not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(backend_host)

# Automatically trust Render's injected service hostname when hosted on Render
_render_host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _render_host and _render_host not in ALLOWED_HOSTS and "*" not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_host)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "apps.accounts",
    "apps.marketplace",
    "apps.smart_fridge",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database — supports SQLite locally and PostgreSQL/MySQL via DATABASE_URL in production
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL:
    # Make relative sqlite:///db.sqlite3 resolve against BASE_DIR
    if DATABASE_URL.startswith("sqlite:///") and not DATABASE_URL.startswith("sqlite:////"):
        sqlite_rel = DATABASE_URL.replace("sqlite:///", "", 1)
        resolved_path = (BASE_DIR / sqlite_rel).resolve()
        DATABASES = {
            "default": {
                "ENGINE": "django.db.backends.sqlite3",
                "NAME": resolved_path,
            }
        }
    else:
        DATABASES = {
            "default": dj_database_url.parse(
                DATABASE_URL,
                conn_max_age=int(os.getenv("DB_CONN_MAX_AGE", "600")),
                ssl_require=_env_bool("DB_SSL_REQUIRE", default=False),
            )
        }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
]

LANGUAGE_CODE = os.getenv("LANGUAGE_CODE", "en-us")
TIME_ZONE = os.getenv("TIME_ZONE", "Asia/Kolkata")
USE_I18N = True
USE_TZ = True

STATIC_URL = os.getenv("STATIC_URL", "/static/")
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = os.getenv("MEDIA_URL", "/media/")
MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", str(BASE_DIR / "media")))

# Cloudinary cloud photo storage (auto-enabled when credentials are provided)
_cloudinary_url = os.getenv("CLOUDINARY_URL", "").strip()
_parsed_cloudinary = urlparse(_cloudinary_url) if _cloudinary_url.startswith("cloudinary://") else None

CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip() or (
    _parsed_cloudinary.hostname or "" if _parsed_cloudinary else ""
)
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "").strip() or (
    _parsed_cloudinary.username or "" if _parsed_cloudinary else ""
)
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "").strip() or (
    _parsed_cloudinary.password or "" if _parsed_cloudinary else ""
)
CLOUDINARY_MEDIA_PREFIX = os.getenv("CLOUDINARY_MEDIA_PREFIX", "harvestloop").strip().strip("/")
CLOUDINARY_SECURE = _env_bool("CLOUDINARY_SECURE", default=True)

USE_CLOUDINARY = bool(
    CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET
)

if USE_CLOUDINARY:
    INSTALLED_APPS += ["cloudinary_storage", "cloudinary"]
    CLOUDINARY_STORAGE = {
        "CLOUD_NAME": CLOUDINARY_CLOUD_NAME,
        "API_KEY": CLOUDINARY_API_KEY,
        "API_SECRET": CLOUDINARY_API_SECRET,
        "SECURE": CLOUDINARY_SECURE,
        "PREFIX": CLOUDINARY_MEDIA_PREFIX or "harvestloop",
    }
    STORAGES = {
        "default": {
            "BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage",
        },
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }
else:
    STORAGES = {
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
        },
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS & CSRF configured cleanly from FRONTEND_URL / BACKEND_URL and overrides
CORS_ALLOW_ALL_ORIGINS = _env_bool("CORS_ALLOW_ALL_ORIGINS", default=False)
CORS_ALLOW_CREDENTIALS = True

_cors_origins = set(_normalize_origin(o) for o in _env_list("CORS_ALLOWED_ORIGINS"))
if FRONTEND_URL:
    _cors_origins.add(FRONTEND_URL)
CORS_ALLOWED_ORIGINS = sorted(o for o in _cors_origins if o)

_csrf_origins = set(_normalize_origin(o) for o in _env_list("CSRF_TRUSTED_ORIGINS"))
for _origin in (FRONTEND_URL, BACKEND_URL):
    if _origin and _origin.startswith(("http://", "https://")):
        _csrf_origins.add(_origin)
if _render_host:
    _csrf_origins.add(f"https://{_render_host}")
CSRF_TRUSTED_ORIGINS = sorted(o for o in _csrf_origins if o)

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = _env_bool("SESSION_COOKIE_SECURE", default=True)
    CSRF_COOKIE_SECURE = _env_bool("CSRF_COOKIE_SECURE", default=True)

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "apps.accounts.authentication.BannedAwareJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticatedOrReadOnly",
    ),
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": os.getenv("THROTTLE_ANON_RATE", "200/minute"),
        "user": os.getenv("THROTTLE_USER_RATE", "600/minute"),
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        hours=int(os.getenv("JWT_ACCESS_TOKEN_LIFETIME_HOURS", "12"))
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(
        days=int(os.getenv("JWT_REFRESH_TOKEN_LIFETIME_DAYS", "7"))
    ),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# Hyper-local platform defaults
DEFAULT_SERVICE_RADIUS_KM = float(os.getenv("DEFAULT_SERVICE_RADIUS_KM", "3.0"))
DEFAULT_RANKING_WEIGHTS = {
    "alpha": float(os.getenv("RANKING_WEIGHT_ALPHA", "0.45")),  # proximity
    "beta": float(os.getenv("RANKING_WEIGHT_BETA", "0.35")),    # urgency (remaining time)
    "gamma": float(os.getenv("RANKING_WEIGHT_GAMMA", "0.20")),  # category compatibility
}
DEFAULT_REMINDER_LEAD_HOURS = int(os.getenv("DEFAULT_REMINDER_LEAD_HOURS", "48"))

# Optional explicit path to the Tesseract binary (e.g. /usr/bin/tesseract)
TESSERACT_CMD = os.getenv("TESSERACT_CMD", "").strip()

# Passwordless demo accounts endpoint (keep False in public production!)
ENABLE_DEMO_ACCOUNTS = _env_bool("ENABLE_DEMO_ACCOUNTS", default=False)
