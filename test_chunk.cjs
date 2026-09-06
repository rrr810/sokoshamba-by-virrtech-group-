
    const vm = require('vm');
    const src = ', '\;
    try {
      new vm.SourceTextModule(src);
    } catch(e) {
      if (e.message.includes('missing ) after argument list')) {
        console.log('Error triggered at or before line:', 998);
        process.exit(1);
      }
    }
    