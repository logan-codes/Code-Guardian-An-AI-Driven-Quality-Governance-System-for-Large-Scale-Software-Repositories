"""
Unit tests for pricing calculations.
"""
from src.core.pricing import calculate_discount, calculate_tax

def test_calculate_discount():
    assert calculate_discount(100.0, 0.2) == 80.0
    assert calculate_discount(50.0, 0.0) == 50.0

def test_calculate_tax():
    assert calculate_tax(100.0, 0.05) == 5.0
