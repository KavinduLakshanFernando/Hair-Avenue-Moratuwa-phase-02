/**
 * One-off codemod: portal legacy fixed overlays to document.body and raise z-index.
 * Safe pattern: `if (!isOpen) return null;` then a single root `<div className="fixed inset-0 z-[100]...">`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const IMPORT_LINE = `import { AppModalPortal } from '@/components/shared/AppModalPortal';\n`;

function walk(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'generated' || name === 'node_modules' || name === 'ui') continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (name.endsWith('.tsx')) acc.push(p);
  }
  return acc;
}

function hasImport(content) {
  return content.includes("from '@/components/shared/AppModalPortal'");
}

function addImport(content) {
  if (hasImport(content)) return content;
  const match = content.match(/^import .+?;\n/gm);
  if (!match?.length) return IMPORT_LINE + content;
  const last = match[match.length - 1];
  const idx = content.indexOf(last) + last.length;
  return content.slice(0, idx) + IMPORT_LINE + content.slice(idx);
}

function patchFile(file) {
  let content = fs.readFileSync(file, 'utf8');
  if (!content.includes('fixed inset-0')) {
    return false;
  }
  if (content.includes('<AppModalPortal')) {
    return false;
  }
  if (!content.includes('isOpen')) {
    return false;
  }

  content = content.replaceAll('z-[100]', 'z-[200]');
  content = content.replaceAll(
    'fixed inset-0 z-40 flex items-center justify-center',
    'fixed inset-0 z-[200] flex items-center justify-center',
  );

  const overlayReturn =
    /return \(\s*\r?\n(\s*)<div className="fixed inset-0 z-\[200\]/;
  const overlayReturnMultiline =
    /return \(\s*\r?\n(\s*)<div\r?\n([\s\S]*?)className="fixed inset-0 z-\[200\]/;

  if (overlayReturn.test(content)) {
    content = content.replace(
      overlayReturn,
      'return (\n$1<AppModalPortal isOpen={isOpen}>\n$1<div className="fixed inset-0 z-[200]',
    );
  } else if (overlayReturnMultiline.test(content)) {
    content = content.replace(
      overlayReturnMultiline,
      'return (\n$1<AppModalPortal isOpen={isOpen}>\n$1<div\n$2className="fixed inset-0 z-[200]',
    );
  } else {
    return false;
  }

  const marker = '<AppModalPortal isOpen={isOpen}>';
  if (!content.includes(marker)) return false;

  const closeTwo =
    /(\s*)<\/div>\s*\r?\n\1<\/div>\s*\r?\n\1\);\s*\r?\n\};?\s*$/;
  const closeOne = /(\s*)<\/div>\s*\r?\n\1\);\s*\r?\n\};?\s*$/;

  if (closeTwo.test(content)) {
    content = content.replace(
      closeTwo,
      '$1</div>\n$1</div>\n$1</AppModalPortal>\n$1);\n};',
    );
    // fix accidental double };
    content = content.replace(/\n};\n};?\s*$/, '\n};');
  } else if (closeOne.test(content)) {
    content = content.replace(closeOne, '$1</div>\n$1</AppModalPortal>\n$1);\n};');
    content = content.replace(/\n};\n};?\s*$/, '\n};');
  } else {
    return false;
  }

  content = addImport(content);
  fs.writeFileSync(file, content, 'utf8');
  return true;
}

const files = walk(SRC);
const updated = [];
const skipped = [];

for (const file of files) {
  try {
    if (patchFile(file)) updated.push(path.relative(SRC, file));
    else if (fs.readFileSync(file, 'utf8').includes('fixed inset-0 z-[200]') || file.includes('fixed inset-0')) {
      if (fs.readFileSync(file, 'utf8').includes('z-[100]') || fs.readFileSync(file, 'utf8').includes('z-40 flex items-center'))
        skipped.push(path.relative(SRC, file));
    }
  } catch (e) {
    skipped.push(`${path.relative(SRC, file)}: ${e.message}`);
  }
}

console.log('Updated:', updated.length);
updated.forEach((f) => console.log('  +', f));
console.log('Skipped (manual):', skipped.length);
skipped.forEach((f) => console.log('  ?', f));