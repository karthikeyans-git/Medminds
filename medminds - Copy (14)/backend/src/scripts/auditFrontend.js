const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = (require('@babel/traverse').default || require('@babel/traverse'));

const SRC_DIR = path.resolve(__dirname, '../../../src');

const JS_GLOBALS = new Set([
  'window', 'document', 'console', 'fetch', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'Math', 'JSON', 'Promise', 'Object', 'Array',
  'String', 'Number', 'Boolean', 'Date', 'Error', 'RegExp', 'alert', 'confirm', 'prompt',
  'localStorage', 'sessionStorage', 'URLSearchParams', 'URL', 'parseInt', 'parseFloat',
  'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'navigator', 'location',
  'history', 'FormData', 'Blob', 'File', 'FileReader', 'Event', 'CustomEvent',
  'requestAnimationFrame', 'cancelAnimationFrame', 'AbortController', 'Headers',
  'Request', 'Response', 'process', 'import', 'undefined', 'null', 'true', 'false',
  'Infinity', 'NaN', 'Symbol', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Proxy', 'Reflect',
  'Intl', 'WebAssembly', 'queueMicrotask', 'structuredClone'
]);

function getAllFiles(dir, exts = ['.jsx', '.js']) {
  let files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(getAllFiles(fullPath, exts));
    } else if (exts.includes(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

function analyzeFile(filePath) {
  const code = fs.readFileSync(filePath, 'utf-8');
  let ast;
  try {
    ast = parser.parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'exportDefaultFrom']
    });
  } catch (err) {
    return { error: `Parse error: ${err.message}` };
  }

  const undeclared = [];

  traverse(ast, {
    ReferencedIdentifier(pathNode) {
      const name = pathNode.node.name;
      if (JS_GLOBALS.has(name)) return;
      if (pathNode.scope.hasBinding(name)) return;

      // Ignore TypeScript type-only references if any
      if (pathNode.parent.type === 'TypeAnnotation') return;

      undeclared.push({
        name,
        line: pathNode.node.loc?.start?.line,
        col: pathNode.node.loc?.start?.column
      });
    }
  });

  return { undeclared };
}

console.log('=== MEDICASE FRONTEND AST AUDIT ===\n');
const files = getAllFiles(SRC_DIR);
console.log(`Scanning ${files.length} files in ${SRC_DIR}...\n`);

let totalIssues = 0;
const issuesByFile = {};

for (const file of files) {
  const relPath = path.relative(SRC_DIR, file).replace(/\\/g, '/');
  const result = analyzeFile(file);

  if (result.error) {
    console.error(`[PARSE ERROR] ${relPath}: ${result.error}`);
    totalIssues++;
  } else if (result.undeclared && result.undeclared.length > 0) {
    // Deduplicate by name and line
    const unique = [];
    const seen = new Set();
    for (const u of result.undeclared) {
      const key = `${u.name}:${u.line}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(u);
      }
    }
    if (unique.length > 0) {
      issuesByFile[relPath] = unique;
      totalIssues += unique.length;
      console.log(`[UNDECLARED IDENTIFIERS] src/${relPath}:`);
      unique.forEach(u => console.log(`   - Line ${u.line}:${u.col} -> "${u.name}" is not defined/imported`));
      console.log('');
    }
  }
}

if (totalIssues === 0) {
  console.log('✓ AUDIT PASSED: No undefined identifiers, missing imports, or syntax errors found in frontend!');
} else {
  console.log(`❌ AUDIT FAILED: Found ${totalIssues} unresolved identifier issues across frontend files.`);
}
