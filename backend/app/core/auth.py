from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from typing import Optional, List
from app.core.config import settings
from app.core.database import get_supabase
import uuid

security = HTTPBearer()


class CurrentUser:
    def __init__(self, id: str, email: str, role: str, company_ids: List[str]):
        self.id = id
        self.email = email
        self.role = role
        self.company_ids = company_ids


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> CurrentUser:
    token = credentials.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # Verify with Supabase
        supabase = get_supabase()
        user_response = supabase.auth.get_user(token)
        if not user_response or not user_response.user:
            raise credentials_exception

        user = user_response.user

        # Get profile with role
        profile = supabase.table("user_profiles").select("*").eq("id", user.id).single().execute()
        if not profile.data:
            raise credentials_exception

        return CurrentUser(
            id=str(user.id),
            email=user.email,
            role=profile.data["role"],
            company_ids=profile.data.get("company_ids", []),
        )
    except Exception:
        raise credentials_exception


def require_roles(*roles: str):
    """Decorator factory to restrict endpoint to specific roles."""
    async def role_checker(current_user: CurrentUser = Depends(get_current_user)):
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {', '.join(roles)}",
            )
        return current_user
    return role_checker


# Role shortcuts
require_admin = require_roles("super_admin", "owner")
require_hr = require_roles("super_admin", "owner", "hr_executive")
require_accounts = require_roles("super_admin", "owner", "accounts_executive")
require_operations = require_roles("super_admin", "owner", "operations_manager", "site_supervisor")
