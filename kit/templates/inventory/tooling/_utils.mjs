import fs from 'node:fs';
import path from 'node:path';

export const IGNORE_DIRS = new Set([
  'node_modules',
  'dist',
  '.wrangler',
  'test-results',
  '.git',
  '.kit',
]);

/**
 * Recursively walk a directory and return file paths matching predicate.
 */
export function walkFiles(dir, predicate = () => true, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out);
    } else if (entry.isFile() && predicate(full, entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Read and parse JSON or JSONC (strips // and block comments and trailing commas).
 */
export function readJsonc(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  let out = '';
  let inStr = false;
  let strChar = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        out += raw[i + 1];
        i += 2;
        continue;
      }
      if (ch === strChar) inStr = false;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = true;
      strChar = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  // Remove trailing commas before } or ]
  const cleaned = out.replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(cleaned);
}

/**
 * Strip JS/TS comments for static analysis (preserves line count).
 */
export function stripCommentsPreserveLines(src) {
  let out = '';
  let inStr = false;
  let strChar = '';
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === strChar) inStr = false;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = true;
      strChar = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/**
 * Parse CLI arguments: [--flag] [--key val] [positionalRoot].
 */
export function parseCliArgs(argv) {
  const flags = new Set();
  const opts = {};
  let root = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root' && i + 1 < argv.length) {
      root = argv[++i];
    } else if (a.startsWith('--')) {
      flags.add(a);
    } else if (!root) {
      root = a;
    }
  }
  return { root: path.resolve(root || process.cwd()), flags, opts };
}

export function isTestFile(name) {
  return /\.(test|e2e|spec)\.(ts|tsx|js|jsx|mjs)$/.test(name);
}
