const fs = require('fs');
const path = require('path');

function search(dir, depth = 0) {
  if (depth > 6) return;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '$Recycle.Bin' || entry.name === 'Windows' || entry.name === 'Program Files' || entry.name === 'Program Files (x86)' || entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        search(fullPath, depth + 1);
      } else if (/\.(xlsx|xls|csv)$/i.test(entry.name) || /doc|med|reg/i.test(entry.name)) {
        if (!fullPath.includes('node_modules')) {
          console.log(fullPath);
        }
      }
    }
  } catch (err) {}
}

console.log('Searching C:\\Users ...');
search('C:\\Users');
console.log('Searching D:\\ ...');
search('D:\\');
