from supabase import create_client, Client
from app.core.config import settings
from typing import AsyncGenerator

_supabase_client: Client | None = None


def get_supabase() -> Client:
    global _supabase_client
    if _supabase_client is None:
        _supabase_client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_KEY,  # Use service key for backend
        )
    return _supabase_client


def get_supabase_anon() -> Client:
    """Anon client respects RLS — use for user-scoped operations."""
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
