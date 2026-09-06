import re

with open('js/pages/admin.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Search for regex or unescaped backticks or missing parens in template literals
for idx, line in enumerate(lines):
    # Check if there's any unescaped \D or strange regex inside template literals
    if '\\D' in line or '${' in line:
        if line.count('${') != line.count('}'):
            print(f"Mismatched ${{ on line {idx+1}: {line}")
    if line.count('`') % 2 != 0:
        # Template literal spans multiple lines
        pass
