#!/usr/bin/env node
// check-tests.mjs: Enforce test integrity, baseline counts, no lint/type suppressions, strict tsconfig/vitest.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTestFile, parseCliArgs, readJsonc, stripCommentsPreserveLines, walkFiles } from './_utils.mjs';

function moduleKeyForTest(rootDir, filePath) {
  const rel = path.relative(rootDir, filePath).split(path.sep).join('/');
  const modMatch = rel.match(/^(backend|web-app-frontend)\/(modules|submodules)\/([^/]+)\//);
  if (modMatch) return `${modMatch[1]}/${modMatch[2]}/${modMatch[3]}`;
  const coreMatch = rel.match(/^(backend|web-app-frontend)\/core\//);
  if (coreMatch) return `${coreMatch[1]}/core`;
  if (rel.startsWith('tests/')) return 'tests';
  return rel.split('/')[0] || 'root';
}

function countTestsInSource(src) {
  const clean = stripCommentsPreserveLines(src);
  const matches = clean.match(/\b(?:it|test)(?:\.each\s*\([^)]*\))?\s*\(/g);
  return matches ? matches.length : 0;
}

function checkTestFiles(rootDir, errors) {
  const counts = {};
  const searchDirs = ['backend', 'web-app-frontend', 'tests']
    .map((d) => path.join(rootDir, d))
    .filter((d) => fs.existsSync(d));

  const testFiles = [];
  for (const dir of searchDirs) {
    walkFiles(dir, (_full, name) => isTestFile(name), testFiles);
  }

  for (const file of testFiles) {
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    // Skip fixtures inside tests/
    if (rel.startsWith('tests/fixtures/')) continue;

    const raw = fs.readFileSync(file, 'utf8');
    const clean = stripCommentsPreserveLines(raw);
    const lines = clean.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const forbidden = line.match(/\b(?:test|it|describe)\.(skip|only|todo|fixme)\b|\b(?:xit|xtest|xdescribe|fit|ftest|fdescribe)\s*\(/);
      if (forbidden) {
        errors.push(`${rel}:${i + 1}: forbidden test modifier "${forbidden[0]}"`);
      }
    }

    const key = moduleKeyForTest(rootDir, file);
    counts[key] = (counts[key] || 0) + countTestsInSource(raw);
  }

  return counts;
}

function checkSuppressions(rootDir, errors) {
  const searchDirs = ['backend', 'web-app-frontend', 'tests']
    .map((d) => path.join(rootDir, d))
    .filter((d) => fs.existsSync(d));

  const codeFiles = [];
  for (const dir of searchDirs) {
    walkFiles(dir, (_full, name) => /\.(ts|tsx|js|jsx|mjs)$/.test(name), codeFiles);
  }

  for (const file of codeFiles) {
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/@ts-ignore\b/.test(line)) {
        errors.push(`${rel}:${i + 1}: @ts-ignore is forbidden`);
      }
      if (/@ts-nocheck\b/.test(line)) {
        errors.push(`${rel}:${i + 1}: @ts-nocheck is forbidden`);
      }
      if (/@ts-expect-error\b/.test(line)) {
        const after = line.split(/@ts-expect-error\b/)[1] || '';
        const cleaned = after.replace(/\*\/\s*$/, '').trim();
        if (!/^--\s+\S/.test(cleaned)) {
          errors.push(`${rel}:${i + 1}: @ts-expect-error requires "-- <reason>"`);
        }
      }
      if (/\beslint-disable\b/.test(line) && !/\beslint-disable-(?:next-)?line\b/.test(line)) {
        errors.push(`${rel}:${i + 1}: file-wide eslint-disable is forbidden`);
      }
      const lineDisable = line.match(/\beslint-disable-(?:next-)?line\b(.*)$/);
      if (lineDisable) {
        const after = lineDisable[1].replace(/\*\/\s*$/, '').trim();
        if (!/--\s+\S/.test(after)) {
          errors.push(`${rel}:${i + 1}: eslint-disable-next-line/line requires "-- <reason>"`);
        }
      }
    }
  }
}

function checkConfigs(rootDir, errors) {
  const tsConfigs = [
    path.join(rootDir, 'tsconfig.json'),
    path.join(rootDir, 'backend', 'tsconfig.json'),
    path.join(rootDir, 'web-app-frontend', 'tsconfig.json'),
  ].filter((p) => fs.existsSync(p));

  for (const cfgPath of tsConfigs) {
    const rel = path.relative(rootDir, cfgPath).split(path.sep).join('/');
    let cfg;
    try {
      cfg = readJsonc(cfgPath);
    } catch (err) {
      errors.push(`${rel}: invalid JSON (${err.message})`);
      continue;
    }
    const opts = cfg.compilerOptions || {};
    if (opts.strict !== true) {
      errors.push(`${rel}: compilerOptions.strict must be true`);
    }
    if (Array.isArray(cfg.exclude)) {
      for (const ex of cfg.exclude) {
        if (/\btests?\b|\*\.test\.|\*\.spec\./i.test(String(ex))) {
          errors.push(`${rel}: exclude must not omit tests ("${ex}")`);
        }
      }
    }
    if (Array.isArray(cfg.include) && cfg.include.length > 0) {
      const hasOnlySrc = cfg.include.every((inc) => !String(inc).includes('*') || /^src\b/.test(String(inc)));
      if (hasOnlySrc && fs.existsSync(path.join(path.dirname(cfgPath), 'modules'))) {
        errors.push(`${rel}: include must cover modules and tests`);
      }
    }
  }

  const vitestConfigs = [
    path.join(rootDir, 'backend', 'vitest.config.ts'),
    path.join(rootDir, 'web-app-frontend', 'vitest.config.ts'),
  ].filter((p) => fs.existsSync(p));

  for (const vPath of vitestConfigs) {
    const rel = path.relative(rootDir, vPath).split(path.sep).join('/');
    const src = stripCommentsPreserveLines(fs.readFileSync(vPath, 'utf8'));
    if (/passWithNoTests\s*:\s*true/.test(src)) {
      errors.push(`${rel}: passWithNoTests: true is forbidden`);
    }
    const hasProjects = /\bprojects\s*:\s*\[/.test(src);
    const excludeMatches = [...src.matchAll(/exclude\s*:\s*\[([^\]]*)\]/gs)];
    for (const match of excludeMatches) {
      const body = match[1];
      if (!hasProjects) {
        if (/modules|\*\.test\.|\*\.spec\./.test(body)) {
          errors.push(`${rel}: vitest exclude must not omit module tests`);
        }
      } else {
        // When splitting into projects (e.g. unit vs routes), allow targeted module test filters,
        // but forbid broad exclusions that omit all module tests or all *.test.*/ *.spec.* files.
        const items = body.split(',').map((s) => s.trim().replace(/^['"`]|['"`]$/g, '')).filter(Boolean);
        const hasBroadExclude = items.some(
          (item) => /^(?:\*\*\/)?modules(?:\/\*\*?)?$/.test(item) || /^(?:\*\*\/)?\*\.(?:test|spec)\.[^/]+$/.test(item),
        );
        if (hasBroadExclude) {
          errors.push(`${rel}: vitest exclude must not omit module tests`);
        }
      }
    }
  }
}

export function checkTests(rootDir, options = {}) {
  const { updateBaseline = false } = options;
  const errors = [];
  const warnings = [];

  const counts = checkTestFiles(rootDir, errors);
  checkSuppressions(rootDir, errors);
  checkConfigs(rootDir, errors);

  const baselinePath = path.join(rootDir, 'tests', 'baseline.json');
  if (updateBaseline) {
    const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.writeFileSync(baselinePath, JSON.stringify(sorted, null, 2) + '\n');
  } else if (fs.existsSync(baselinePath)) {
    let baseline;
    try {
      baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    } catch (err) {
      errors.push(`tests/baseline.json: invalid JSON (${err.message})`);
      baseline = null;
    }
    if (baseline && typeof baseline === 'object') {
      for (const [key, minCount] of Object.entries(baseline)) {
        const actual = counts[key] || 0;
        if (actual < minCount) {
          errors.push(`Test count decreased for ${key}: baseline ${minCount}, found ${actual}`);
        }
      }
    }
  } else {
    warnings.push('tests/baseline.json not found (skipping baseline comparison)');
  }

  return { ok: errors.length === 0, errors, warnings, counts };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { root, flags } = parseCliArgs(process.argv.slice(2));
  const updateBaseline = flags.has('--update-baseline');
  const res = checkTests(root, { updateBaseline });
  for (const w of res.warnings) console.warn(`WARN: ${w}`);
  for (const e of res.errors) console.error(`ERROR: ${e}`);
  if (res.ok) {
    const total = Object.values(res.counts).reduce((a, b) => a + b, 0);
    console.log(`check-tests: OK (${total} tests across ${Object.keys(res.counts).length} groups${updateBaseline ? ', baseline updated' : ''})`);
    process.exit(0);
  } else {
    console.error(`check-tests: ${res.errors.length} error(s)`);
    process.exit(1);
  }
}
