const fs = require('fs');
const code = fs.readFileSync('js/pages/admin.js', 'utf8');
const lines = code.split('\n');

// Find which template literal or bracket is unclosed
let stack = [];
for (let lineNum = 1; lineNum <= lines.length; lineNum++) {
  const line = lines[lineNum - 1];
  for (let col = 0; col < line.length; col++) {
    const char = line[col];
    // Check braces/parens outside string literals
  }
}

// Test parsing with vm
const vm = require('vm');
for (let i = 1; i <= lines.length; i++) {
  const testCode = lines.slice(0, i).join('\n');
  try {
    new vm.Script(testCode.replace(/import .*/g, '// import').replace(/export .*/g, '// export'));
  } catch (e) {
    if (e.message.includes('missing ) after argument list') || e.message.includes('Unexpected token') || e.message.includes('Unterminated')) {
      // Check if closing pending blocks fixes it
    }
  }
}

// Let's test compiling small function blocks
console.log('Total lines in js/pages/admin.js:', lines.length);
