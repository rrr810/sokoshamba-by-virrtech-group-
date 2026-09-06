
const vm = require('vm');
const fs = require('fs');
const src = fs.readFileSync('js/pages/admin.js', 'utf8');

try {
  new vm.SourceTextModule(src);
  console.log('Module syntax is 100% valid!');
} catch (e) {
  console.error('Syntax Error:', e.message);
  console.error(e.stack);
}
