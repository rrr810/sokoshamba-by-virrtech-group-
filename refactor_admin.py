with open('js/pages/admin.js', 'r', encoding='utf-8') as f:
    code = f.read()

# Let's inspect where table() is used in tabs
print("Checking table usages in js/pages/admin.js...")
