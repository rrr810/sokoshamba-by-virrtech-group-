
const esprima = require('esprima');
const fs = require('fs');
const code = fs.readFileSync('js/pages/admin.js', 'utf8');
try {
  esprima.parseModule(code, { loc: true });
  console.log('No syntax error found by esprima');
} catch(err) {
  console.log('Esprima syntax error on Line:', err.lineNumber, 'Column:', err.column, err.description);
}
