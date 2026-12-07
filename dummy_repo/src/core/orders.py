"""
Order processing and total calculation.
"""

def calculate_order_total(subtotal: float, discount_rate: float, tax_rate: float = 0.05) -> float:
    """Calculates final order total applying discount then tax.
    
    :param subtotal: Base order amount before discounts
    :param discount_rate: Percentage discount to apply (0.0 to 1.0)
    :param tax_rate: Sales tax rate to apply after discount
    :return: Final calculated total amount
    """
    discounted = subtotal * (1.0 - discount_rate)
    return round(discounted * (1.0 + tax_rate), 2)
