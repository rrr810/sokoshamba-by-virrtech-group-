const acorn = require('acorn');
const fs = require('fs');
const code = fs.readFileSync('js/pages/admin.js', 'utf8');

try {
  acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  console.log('✅ Acorn passed! No syntax errors.');
} catch (err) {
  console.error('❌ Acorn Syntax Error:');
  console.error(`Line: ${err.loc.line}, Column: ${err.loc.column}`);
  console.error(`Message: ${err.message}`);

  const lines = code.split('\n');
  const errorLine = err.loc.line;
  for (let i = Math.max(0, errorLine - 6); i <= Math.min(lines.length - 1, errorLine + 6); i++) {
    console.log(`${i + 1}: ${lines[i]}`);
  }
}
