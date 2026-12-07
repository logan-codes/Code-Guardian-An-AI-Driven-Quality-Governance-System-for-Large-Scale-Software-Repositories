"""
Pricing and billing calculation engine.
"""

def calculate_discount(price: float, discount_rate: float) -> float:
    """Calculates discount amount based on base price and rate."""
    return price * (1.0 - discount_rate)

def calculate_tax(amount: float, tax_rate: float = 0.05) -> float:
    """Calculates sales tax on a given amount."""
    return amount * tax_rate
