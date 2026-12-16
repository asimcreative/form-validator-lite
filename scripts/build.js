// Builds dist/ from src/ without any dependencies:
//   form-validator-lite.mjs     ES module
//   form-validator-lite.umd.js  UMD: CommonJS, AMD or the global `formValidatorLite`
//   *.min.mjs / *.min.js        the same without comments and indentation
//   form-validator-lite.css     optional default styles
//
// The source files are plain ES modules that only import each other, so the
// bundle is the files joined in dependency order, with the relative imports
// removed and the `export` keywords turned into one export list at the end.
// Run with: npm run build

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const NAME = 'form-validator-lite';
const GLOBAL = 'formValidatorLite';

// Dependency order: a file only uses names from files listed before it.
export const SOURCES = ['utils.js', 'messages.js', 'rules.js', 'pakistan.js', 'remote.js', 'core.js', 'dom.js'];

const IMPORT = /^import\s+[^;]*?\s+from\s+['"]\.\/[\w.-]+['"];[ \t]*\r?\n/gm;
const EXPORT = /^export\s+(?=(?:async\s+)?function\b|class\b|const\b|let\b)/gm;
const DECLARED = /^(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
const EXPORTED = /^export\s+(?:async\s+)?(?:function\*?|class|const|let)\s+([A-Za-z_$][\w$]*)/gm;

const REGEX_BEFORE = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);

/**
 * A small, safe minifier: removes comments (keeping /*! banners), leading
 * indentation and blank lines. Strings, template literals and regular
 * expression literals are copied untouched. Names are not shortened.
 */
export function strip(code) {
  let out = '';
  let i = 0;
  let last = '';
  const n = code.length;
  const copyQuoted = (quote) => {
    let j = i + 1;
    while (j < n && code[j] !== quote) {
      if (code[j] === '\\') j++;
      else if (quote === '`' && code[j] === '$' && code[j + 1] === '{') {
        let depth = 1;
        j += 2;
        while (j < n && depth) {
          if (code[j] === '{') depth++;
          else if (code[j] === '}') depth--;
          else if (code[j] === "'" || code[j] === '"' || code[j] === '`') {
            const q = code[j];
            j++;
            while (j < n && code[j] !== q) j += code[j] === '\\' ? 2 : 1;
          }
          j++;
        }
        continue;
      }
      j++;
    }
    out += code.slice(i, j + 1);
    i = j + 1;
    last = quote;
  };
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '*' && code[i + 2] !== '!') {
      i = code.indexOf('*/', i + 2) + 2;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      copyQuoted(ch);
      continue;
    }
    const prevWord = /(?:return|typeof|case|in|of|delete|void|throw|new)$/.test(out.trimEnd());
    if (ch === '/' && (REGEX_BEFORE.has(last) || last === '' || prevWord)) {
      let j = i + 1;
      let inClass = false;
      while (j < n && (code[j] !== '/' || inClass)) {
        if (code[j] === '\\') j++;
        else if (code[j] === '[') inClass = true;
        else if (code[j] === ']') inClass = false;
        j++;
      }
      j++;
      while (/[a-z]/.test(code[j])) j++;
      out += code.slice(i, j);
      i = j;
      last = '/';
      continue;
    }
    out += ch;
    if (!/\s/.test(ch)) last = ch;
    i++;
  }
  return out
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n') + '\n';
}

function read(file) {
  return readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n');
}

/** Returns { 'file name': 'contents' } for everything in dist/. */
export function build() {
  const pkg = JSON.parse(read('package.json'));
  const banner = `/*! ${NAME} v${pkg.version} | MIT License | (c) 2026 Muhammad Asim Saleem | https://github.com/asimcreative/${NAME} */`;
  // The public API is what src/index.js re-exports; other exports stay internal.
  const names = [...read('src/index.js').matchAll(/export\s*\{([^}]*)\}\s*from/g)].flatMap((m) =>
    m[1].split(',').map((n) => n.trim()).filter(Boolean)
  );
  const exported = new Set();
  const declared = new Map();
  const parts = [];

  for (const file of SOURCES) {
    const source = read('src/' + file);
    if (/^export\s+(default|\{|\*)/m.test(source)) throw new Error(`${file}: only "export function|class|const|let" is supported`);
    for (const [, name] of source.matchAll(DECLARED)) {
      if (declared.has(name)) throw new Error(`"${name}" is declared in both ${declared.get(name)} and ${file}`);
      declared.set(name, file);
    }
    for (const [, name] of source.matchAll(EXPORTED)) exported.add(name);
    const body = source.replace(IMPORT, '').replace(EXPORT, '');
    if (/^import\s/m.test(body)) throw new Error(`${file}: unexpected import left after bundling`);
    parts.push(`// --- src/${file}\n\n${body.trim()}\n`);
  }

  for (const name of names) if (!exported.has(name)) throw new Error(`src/index.js exports "${name}", which no source file exports`);
  const code = parts.join('\n');
  const list = names.join(',\n  ');

  const esm = `${banner}\n${code}\nexport {\n  ${list},\n};\n\nexport default {\n  ${list},\n};\n`;

  const umd = `${banner}
(function (root, factory) {
  if (typeof exports === 'object' && typeof module !== 'undefined') module.exports = factory();
  else if (typeof define === 'function' && define.amd) define(factory);
  else (root = typeof globalThis !== 'undefined' ? globalThis : root || self).${GLOBAL} = factory();
})(this, function () {
'use strict';

${code}
const api = {
  ${list},
};
api.default = api;
return api;
});
`;

  const min = (text) => `${banner}\n${strip(text.slice(banner.length + 1))}`;
  const css = `${banner}\n${read('src/styles.css').trim()}\n`;

  return {
    files: {
      [`${NAME}.mjs`]: esm,
      [`${NAME}.umd.js`]: umd,
      [`${NAME}.min.mjs`]: min(esm),
      [`${NAME}.min.js`]: min(umd),
      [`${NAME}.css`]: css,
      'package.json': '{\n  "type": "commonjs"\n}\n',
    },
    names,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isMain) {
  const { files } = build();
  mkdirSync(root + 'dist', { recursive: true });
  for (const [file, text] of Object.entries(files)) {
    writeFileSync(root + 'dist/' + file, text);
    const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
    console.log(`dist/${file}`.padEnd(34), kb(text.length).padStart(9), `${kb(gzipSync(text).length)} gzip`.padStart(14));
  }
}
