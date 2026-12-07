"""
Unit tests for authentication security functions.
"""
from src.security.auth import hash_password, verify_token

def test_hash_password():
    h1 = hash_password("secret123", "salt1")
    assert len(h1) == 64

def test_verify_token():
    assert verify_token("valid_token_1234567") is True
    assert verify_token("short") is False
