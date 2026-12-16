#!/usr/bin/env node
// pack.mjs: Đóng gói vibecode/ ra thư mục ngoài repo để giao học viên.
//
// Cách dùng:
//   node vibecode/kit/tools/pack.mjs [--out <dir>] [--src <vibecode-dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SRC = path.resolve(__dirname, '../..');
const DEFAULT_OUT = path.resolve(DEFAULT_SRC, '..', '..', 'vibecode-pack');

export const EXCLUDE_NAMES = new Set([
  'node_modules',
  '.wrangler',
  'dist',
  'test-results',
  '.kit',
  '.DS_Store',
]);

function isSubpath(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function copyFiltered(srcDir, destDir) {
  let count = 0;
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (EXCLUDE_NAMES.has(entry.name)) continue;
    const s = path.join(srcDir, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      count += copyFiltered(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      count++;
    } else if (entry.isSymbolicLink()) {
      const target = fs.readlinkSync(s);
      fs.symlinkSync(target, d);
      count++;
    }
  }
  return count;
}

export function packVibecode({ srcDir = DEFAULT_SRC, outDir = DEFAULT_OUT } = {}) {
  const absSrc = path.resolve(srcDir);
  const absOut = path.resolve(outDir);

  if (!fs.existsSync(absSrc) || !fs.statSync(absSrc).isDirectory()) {
    throw new Error(`Không tìm thấy thư mục nguồn: ${absSrc}`);
  }
  if (isSubpath(absSrc, absOut) || isSubpath(absOut, absSrc)) {
    throw new Error(`Thư mục đích (${absOut}) không được nằm trong hoặc chứa thư mục nguồn (${absSrc}).`);
  }

  fs.rmSync(absOut, { recursive: true, force: true });
  const copiedFiles = copyFiltered(absSrc, absOut);
  return { srcDir: absSrc, outDir: absOut, copiedFiles };
}

function printUsage() {
  console.log(`Cách dùng:
  pack.mjs [--out <dir>] [--src <vibecode-dir>]`);
}

function parseArgs(argv) {
  const args = { out: DEFAULT_OUT, src: DEFAULT_SRC, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const take = () => {
      if (i + 1 >= argv.length) {
        console.error(`Thiếu giá trị sau ${a}.`);
        process.exit(1);
      }
      return argv[++i];
    };
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--out') args.out = path.resolve(take());
    else if (a === '--src') args.src = path.resolve(take());
    else {
      console.error(`Không hiểu tuỳ chọn ${a}.`);
      process.exit(1);
    }
  }
  return args;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    process.exit(0);
  }
  try {
    const res = packVibecode({ srcDir: args.src, outDir: args.out });
    console.log(`Đã đóng gói ${res.copiedFiles} tệp từ ${res.srcDir} → ${res.outDir}`);
    process.exit(0);
  } catch (err) {
    console.error(`LỖI: ${err.message}`);
    process.exit(1);
  }
}
