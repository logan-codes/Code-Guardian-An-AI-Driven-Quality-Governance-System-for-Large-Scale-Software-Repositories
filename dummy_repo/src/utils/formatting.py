"""
Formatting helper utilities for numbers and text.
"""

def format_currency(amount: float, currency_symbol: str = "$") -> str:
    """Formats float amount into currency string."""
    return f"{currency_symbol}{amount:,.2f}"

def slugify(text: str) -> str:
    """Converts a string to a clean URL slug."""
    return "-".join(text.lower().strip().split())
