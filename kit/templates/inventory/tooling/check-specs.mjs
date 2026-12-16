#!/usr/bin/env node
// check-specs.mjs: traceability between specs and code only: R/U rules <-> test names (U skipped in fast mode), specs/DESIGN.md screens <-> web-app-frontend/core/routes.ts (+ sketch pages exist), backend API routes <-> tests.
// Spec format (line limits, headings, PLAN status/checkboxes, links) is guidance in tooling/spec-templates/, not enforced.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTestFile, parseCliArgs, stripCommentsPreserveLines, walkFiles } from './_utils.mjs';

function checkDesignAndRoutes(rootDir, errors) {
  const designPath = path.join(rootDir, 'specs', 'DESIGN.md');
  if (!fs.existsSync(designPath)) return;
  const raw = fs.readFileSync(designPath, 'utf8');

  // Parse ## Màn hình table rows
  const sectionMatch = raw.match(/##\s+Màn hình\s*\n([\s\S]*?)(?=\n##\s+|$)/i);
  if (!sectionMatch) return;

  const designRoutes = new Set();
  const lines = sectionMatch[1].split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || /^\|\s*[-:]+/.test(trimmed) || /^\|\s*Route\s*\|/i.test(trimmed)) continue;
    const cells = trimmed.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) continue;
    const route = cells[0].replace(/`/g, '').trim();
    if (route.startsWith('/')) designRoutes.add(route);

    const linkMatch = cells[1].match(/\[[^\]]*\]\(([^)]+)\)/);
    if (linkMatch) {
      const sketchResolved = path.resolve(path.dirname(designPath), linkMatch[1].split('#')[0]);
      if (!fs.existsSync(sketchResolved)) {
        errors.push(`specs/DESIGN.md: sketch page "${linkMatch[1]}" for route "${route}" does not exist`);
      }
    }
  }

  const routesTsPath = path.join(rootDir, 'web-app-frontend', 'core', 'routes.ts');
  if (fs.existsSync(routesTsPath)) {
    const src = stripCommentsPreserveLines(fs.readFileSync(routesTsPath, 'utf8'));
    const codeRoutes = new Set();
    const pm = src.matchAll(/\bpath\s*:\s*['"]([^'"]+)['"]/g);
    for (const m of pm) {
      if (m[1].startsWith('/')) codeRoutes.add(m[1]);
    }
    for (const r of codeRoutes) {
      if (!designRoutes.has(r)) {
        errors.push(`web-app-frontend/core/routes.ts: route "${r}" is missing from specs/DESIGN.md Màn hình table`);
      }
    }
    for (const r of designRoutes) {
      if (!codeRoutes.has(r)) {
        errors.push(`specs/DESIGN.md: route "${r}" is missing from web-app-frontend/core/routes.ts`);
      }
    }
  }
}

function extractTestNames(src) {
  const clean = stripCommentsPreserveLines(src);
  const names = [];
  const re = /\b(?:it|test)(?:\.each\s*\([^)]*\))?\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    names.push(m[2]);
  }
  return names;
}

function extractRoutesFromFile(src) {
  const clean = stripCommentsPreserveLines(src);
  const routes = [];
  const re = /\.\s*(get|post|put|patch|delete)\s*\(\s*(['"`])([^'"`]+)\2/gi;
  let m;
  while ((m = re.exec(clean)) !== null) {
    routes.push({ method: m[1].toUpperCase(), path: m[3] });
  }
  return routes;
}

function extractRouteCallsFromTests(testSources) {
  const normCallPath = (p) => p.replace(/\$\{[^}]+\}/g, '1');
  const calls = [];
  for (const src of testSources) {
    const clean = stripCommentsPreserveLines(src);
    // Pattern 1: request('GET', '/path')
    for (const m of clean.matchAll(/\brequest\s*\(\s*['"](GET|POST|PUT|PATCH|DELETE)['"]\s*,\s*['"`]([^'"`?]+)/gi)) {
      calls.push({ method: m[1].toUpperCase(), path: normCallPath(m[2]) });
    }
    // Pattern 2: .get('/path'), .post('/path')
    for (const m of clean.matchAll(/\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`?]+)/gi)) {
      calls.push({ method: m[1].toUpperCase(), path: normCallPath(m[2]) });
    }
    // Pattern 3: app.request('/path') (defaults to GET unless method specified)
    for (const m of clean.matchAll(/\bapp\.request\s*\(\s*['"`]([^'"`?]+)['"`](?:\s*,\s*\{[^}]*method\s*:\s*['"](GET|POST|PUT|PATCH|DELETE)['"])?/gi)) {
      calls.push({ method: (m[2] || 'GET').toUpperCase(), path: normCallPath(m[1]) });
    }
    // Pattern 4: sendJson(actor, 'METHOD', '/path') or send(actor, 'METHOD', '/path')
    for (const m of clean.matchAll(/\b(?:sendJson|send)\s*\([^,]+,\s*['"](GET|POST|PUT|PATCH|DELETE)['"]\s*,\s*['"`]([^'"`?]+)/gi)) {
      calls.push({ method: m[1].toUpperCase(), path: normCallPath(m[2]) });
    }
    // Pattern 5: callApi('/path', ...) / callApiAnonymous('/path', ...) / request('/path', ...)
    for (const m of clean.matchAll(/\b(?:callApi|callApiAnonymous|request)\s*\(\s*['"`]([^'"`?]+)['"`](?:\s*,\s*([^)\n]+))?/gi)) {
      const rest = m[2] || '';
      const methodMatch = rest.match(/(?:jsonBody\s*\(\s*|method\s*:\s*)['"](GET|POST|PUT|PATCH|DELETE)['"]/i);
      calls.push({ method: (methodMatch?.[1] || 'GET').toUpperCase(), path: normCallPath(m[1]) });
    }
    // Pattern 6: post('/path', ...) helper in auth.test.ts
    for (const m of clean.matchAll(/\bpost\s*\(\s*['"`]([^'"`?]+)['"`]/gi)) {
      calls.push({ method: 'POST', path: normCallPath(m[1]) });
    }
  }
  return calls;
}

function routePathMatches(routePattern, calledPath, modName) {
  // Normalize trailing slash
  const norm = (p) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p);
  const pat = norm(routePattern);
  const call = norm(calledPath);

  // Convert :param into wildcard segment
  const regexBody = pat
    .split('/')
    .map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');

  if (new RegExp(`^${regexBody}$`).test(call)) return true;
  // Allow mounted prefix in full-app tests (e.g. /api/notes + /:id -> /api/notes/123)
  if (pat === '/' && new RegExp(`/${modName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(call)) return true;
  if (pat !== '/' && new RegExp(`${regexBody}$`).test(call)) return true;
  return false;
}

// Fast mode (project.json "mode": "nhanh"): screen rules U<n> are checked by smoke screenshots + review, not by tests.
function isFastMode(rootDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(rootDir, 'project.json'), 'utf8')).mode === 'nhanh';
  } catch {
    return false;
  }
}

function checkModulesSpecsAndTests(rootDir, errors) {
  const fast = isFastMode(rootDir);
  for (const side of ['backend', 'web-app-frontend']) {
    const codePrefix = side === 'backend' ? 'R' : 'U';
    for (const kind of ['modules', 'submodules']) {
      const baseDir = path.join(rootDir, side, kind);
      if (!fs.existsSync(baseDir)) continue;
      for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const modName = entry.name;
        const modDir = path.join(baseDir, modName);
        const relDir = `${side}/${kind}/${modName}`;
        const specPath = path.join(modDir, 'SPEC.md');
        if (!fs.existsSync(specPath)) continue;

        const specRaw = fs.readFileSync(specPath, 'utf8');

        // Extract R<n> / U<n> codes from ## Luật
        const definedCodes = new Set();
        const codeRe = new RegExp(`\\b(${codePrefix}\\d+)\\b`, 'g');
        const rulesSection = specRaw.match(/##\s+Luật\s*\n([\s\S]*?)(?=\n##\s+|$)/i);
        if (rulesSection) {
          let cm;
          while ((cm = codeRe.exec(rulesSection[1])) !== null) {
            definedCodes.add(cm[1]);
          }
        }

        const testsDir = path.join(modDir, 'tests');
        const testFiles = fs.existsSync(testsDir) ? walkFiles(testsDir, (_f, n) => isTestFile(n)) : [];
        const testSources = testFiles.map((f) => fs.readFileSync(f, 'utf8'));
        const testNames = testSources.flatMap(extractTestNames);

        if (testFiles.length > 0 && definedCodes.size > 0) {
          const testedCodes = new Set();
          for (const name of testNames) {
            for (const m of name.matchAll(/\b([RU]\d+)\b/g)) {
              const code = m[1];
              if (!definedCodes.has(code)) {
                errors.push(`${relDir}: test "${name}" references unknown rule code "${code}" not in SPEC.md`);
              } else {
                testedCodes.add(code);
              }
            }
          }
          for (const code of definedCodes) {
            if (fast && side === 'web-app-frontend') break;
            if (!testedCodes.has(code)) {
              errors.push(`${relDir}: rule "${code}" in SPEC.md has no test name containing "${code}"`);
            }
          }
        }

        // Backend route <-> test check
        if (side === 'backend' && testFiles.length > 0) {
          const routeFiles = walkFiles(modDir, (_f, n) => /\.route\.(ts|js|mjs)$/.test(n));
          const calls = extractRouteCallsFromTests(testSources);
          for (const rf of routeFiles) {
            const routes = extractRoutesFromFile(fs.readFileSync(rf, 'utf8'));
            for (const rt of routes) {
              const matched = calls.some(
                (c) => c.method === rt.method && routePathMatches(rt.path, c.path, modName)
              );
              if (!matched) {
                errors.push(`${relDir}: route ${rt.method} ${rt.path} has no matching call in tests/`);
              }
            }
          }
        }
      }
    }
  }
}

export function checkSpecs(rootDir) {
  const errors = [];
  const warnings = [];
  checkDesignAndRoutes(rootDir, errors);
  checkModulesSpecsAndTests(rootDir, errors);
  return { ok: errors.length === 0, errors, warnings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { root } = parseCliArgs(process.argv.slice(2));
  const res = checkSpecs(root);
  for (const w of res.warnings) console.warn(`WARN: ${w}`);
  for (const e of res.errors) console.error(`ERROR: ${e}`);
  if (res.ok) {
    console.log('check-specs: OK');
    process.exit(0);
  } else {
    console.error(`check-specs: ${res.errors.length} error(s)`);
    process.exit(1);
  }
}
