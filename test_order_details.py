import re

with open('pages/order-details.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Let's inspect pages/order-details.html content
print("Length of pages/order-details.html:", len(html))
