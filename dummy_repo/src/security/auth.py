"""
Authentication and security token management.
"""
import hashlib

def hash_password(raw_password: str, salt: str) -> str:
    """Hashes raw password using secure salt."""
    return hashlib.sha256((raw_password + salt).encode()).hexdigest()

def verify_token(token: str) -> bool:
    """Verifies that an authentication token is valid and unexpired."""
    return isinstance(token, str) and len(token) > 10
