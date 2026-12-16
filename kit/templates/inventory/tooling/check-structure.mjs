#!/usr/bin/env node
// check-structure.mjs: Enforce module/submodule boundaries, pure contract, deny-deps, naming, migrations, repo SQL safety, and route validation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTestFile, parseCliArgs, stripCommentsPreserveLines, walkFiles } from './_utils.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DENY_DEPS_PATH = path.join(THIS_DIR, 'deny-deps.json');

function loadDenyDeps(rootDir) {
  const localPath = path.join(rootDir, 'tooling', 'deny-deps.json');
  const p = fs.existsSync(localPath) ? localPath : DEFAULT_DENY_DEPS_PATH;
  if (!fs.existsSync(p)) return {};
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  return data.denied || {};
}

function readPlanStatus(rootDir) {
  const planPath = path.join(rootDir, 'specs', 'PLAN.md');
  if (!fs.existsSync(planPath)) return null;
  const content = fs.readFileSync(planPath, 'utf8');
  const m = content.match(/^Trạng thái:\s*(\S+)/m);
  return m ? m[1].trim() : null;
}

function readModuleNeeds(specPath) {
  if (!fs.existsSync(specPath)) return [];
  const content = fs.readFileSync(specPath, 'utf8');
  const m = content.match(/^needs:\s*(.+)$/m);
  if (!m) return [];
  const raw = m[1].trim();
  if (!raw || raw === '–' || raw === '-' || raw.toLowerCase() === 'none') return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractImports(src) {
  const clean = stripCommentsPreserveLines(src);
  const specs = [];
  const patterns = [
    /(?:import|export)\s+(?:type\s+)?(?:[^'"`]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      specs.push(m[1]);
    }
  }
  return specs;
}

function resolveRelativeImport(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.mjs`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
    path.join(base, 'index.js'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

function checkDenyDeps(rootDir, errors) {
  const denied = loadDenyDeps(rootDir);
  const pkgFiles = walkFiles(rootDir, (_full, name) => name === 'package.json');
  for (const pkgPath of pkgFiles) {
    const rel = path.relative(rootDir, pkgPath).split(path.sep).join('/');
    if (rel.startsWith('tooling/fixtures/')) continue;
    let pkg;
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch (err) {
      errors.push(`${rel}: invalid JSON (${err.message})`);
      continue;
    }
    for (const section of ['dependencies', 'devDependencies', 'peerDependencies']) {
      const deps = pkg[section];
      if (!deps || typeof deps !== 'object') continue;
      for (const dep of Object.keys(deps)) {
        if (denied[dep]) {
          errors.push(`${rel}: forbidden dependency "${dep}" (${denied[dep]})`);
        }
      }
    }
  }
}

function checkModuleCompleteness(rootDir, errors, warnings) {
  const status = readPlanStatus(rootDir);
  for (const side of ['backend', 'web-app-frontend']) {
    for (const kind of ['modules', 'submodules']) {
      const baseDir = path.join(rootDir, side, kind);
      if (!fs.existsSync(baseDir)) continue;
      const entries = fs.readdirSync(baseDir, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const entry of entries) {
        const name = entry.name;
        const modDir = path.join(baseDir, name);
        const relDir = `${side}/${kind}/${name}`;

        if (kind === 'submodules') {
          const sm = name.match(/^([a-z0-9-]+)--([a-z0-9-]+)$/);
          if (!sm || sm[1] === sm[2]) {
            errors.push(`${relDir}: submodule name must be "<a>--<b>" with distinct kebab-case module names`);
          }
        }

        const specPath = path.join(modDir, 'SPEC.md');
        if (!fs.existsSync(specPath)) {
          errors.push(`${relDir}: missing SPEC.md`);
        }

        const allFiles = walkFiles(modDir);
        const nonSpecFiles = allFiles.filter((f) => path.basename(f) !== 'SPEC.md');
        if (nonSpecFiles.length === 0) {
          if (status === 'xong') {
            errors.push(`${relDir}: module only has SPEC.md while PLAN.md Trạng thái is "xong"`);
          } else {
            warnings.push(`${relDir}: module only has SPEC.md (in design)`);
          }
          continue;
        }

        const hasIndex = fs.existsSync(path.join(modDir, 'index.ts')) || fs.existsSync(path.join(modDir, 'index.tsx'));
        if (!hasIndex) {
          errors.push(`${relDir}: missing index.ts`);
        }
        const testsDir = path.join(modDir, 'tests');
        const testFiles = fs.existsSync(testsDir) ? walkFiles(testsDir, (_f, n) => isTestFile(n)) : [];
        if (testFiles.length === 0) {
          errors.push(`${relDir}: missing tests/ with at least 1 test file`);
        }
      }
    }
  }
}

function checkBoundaries(rootDir, errors) {
  for (const side of ['backend', 'web-app-frontend']) {
    const sideDir = path.join(rootDir, side);
    if (!fs.existsSync(sideDir)) continue;

    // Cache module needs
    const needsMap = new Map();
    const modulesDir = path.join(sideDir, 'modules');
    if (fs.existsSync(modulesDir)) {
      for (const d of fs.readdirSync(modulesDir, { withFileTypes: true })) {
        if (d.isDirectory()) {
          needsMap.set(d.name, new Set(readModuleNeeds(path.join(modulesDir, d.name, 'SPEC.md'))));
        }
      }
    }

    const codeFiles = walkFiles(sideDir, (_f, n) => /\.(ts|tsx|js|jsx|mjs)$/.test(n));
    for (const file of codeFiles) {
      const rel = path.relative(rootDir, file).split(path.sep).join('/');
      const src = fs.readFileSync(file, 'utf8');
      const imports = extractImports(src);

      const modMatch = rel.match(new RegExp(`^${side}/modules/([^/]+)/`));
      const subMatch = rel.match(new RegExp(`^${side}/submodules/([^/]+)/`));

      for (const spec of imports) {
        // Frontend -> Backend rule
        if (side === 'web-app-frontend') {
          if (spec.startsWith('backend/') && spec !== 'backend/contract') {
            errors.push(`${rel}: frontend may only import "backend/contract", got "${spec}"`);
            continue;
          }
          if (spec.startsWith('.')) {
            const resolved = resolveRelativeImport(file, spec);
            if (resolved) {
              const targetRel = path.relative(rootDir, resolved).split(path.sep).join('/');
              if (targetRel.startsWith('backend/')) {
                errors.push(`${rel}: frontend must import backend via "backend/contract", not relative path "${spec}"`);
                continue;
              }
            } else if (spec.includes('/backend/')) {
              errors.push(`${rel}: frontend must import backend via "backend/contract", not relative path "${spec}"`);
              continue;
            }
          }
        }

        if (!spec.startsWith('.')) continue;
        const resolved = resolveRelativeImport(file, spec);
        if (!resolved) continue;
        const targetRel = path.relative(rootDir, resolved).split(path.sep).join('/');

        // Check submodule import restriction: only core/app.ts, core/App.tsx, or same submodule
        const targetSub = targetRel.match(new RegExp(`^${side}/submodules/([^/]+)/`));
        if (targetSub) {
          const isAllowedEntry =
            (side === 'backend' && rel === 'backend/core/app.ts') ||
            (side === 'web-app-frontend' && rel === 'web-app-frontend/core/App.tsx') ||
            (subMatch && subMatch[1] === targetSub[1]);
          if (!isAllowedEntry) {
            errors.push(`${rel}: only ${side}/core/${side === 'backend' ? 'app.ts' : 'App.tsx'} may import submodule "${targetSub[1]}"`);
          }
        }

        // Inside a module
        if (modMatch) {
          const modName = modMatch[1];
          const inSameModule = targetRel.startsWith(`${side}/modules/${modName}/`);
          const inCore = targetRel.startsWith(`${side}/core/`);
          if (inSameModule || inCore) continue;

          const targetMod = targetRel.match(new RegExp(`^${side}/modules/([^/]+)/(.+)$`));
          if (targetMod) {
            const [, depMod, depFile] = targetMod;
            const needs = needsMap.get(modName) || new Set();
            if (!needs.has(depMod)) {
              errors.push(`${rel}: imports "${depMod}" which is not in needs of ${side}/modules/${modName}/SPEC.md`);
            } else if (depFile !== 'index.ts' && depFile !== 'index.tsx') {
              errors.push(`${rel}: must import "${depMod}" via index.ts, not internal file "${depFile}"`);
            }
          } else if (
            !targetSub &&
            !((isTestFile(path.basename(file)) || rel.startsWith(`${side}/modules/${modName}/tests/`)) && targetRel.startsWith('tests/fixtures/'))
          ) {
            errors.push(`${rel}: module cannot import outside core/ or needed modules ("${targetRel}")`);
          }
        }

        // Inside a submodule <a>--<b>
        if (subMatch) {
          const subName = subMatch[1];
          const parts = subName.split('--');
          const allowedMods = parts.length === 2 ? new Set(parts) : new Set();
          const inSameSub = targetRel.startsWith(`${side}/submodules/${subName}/`);
          const inCore = targetRel.startsWith(`${side}/core/`);
          if (inSameSub || inCore) continue;

          const targetMod = targetRel.match(new RegExp(`^${side}/modules/([^/]+)/(.+)$`));
          if (targetMod) {
            const [, depMod, depFile] = targetMod;
            if (!allowedMods.has(depMod)) {
              errors.push(`${rel}: submodule "${subName}" may only import modules ${[...allowedMods].join(' and ')}, not "${depMod}"`);
            } else if (depFile !== 'index.ts' && depFile !== 'index.tsx') {
              errors.push(`${rel}: submodule "${subName}" must import "${depMod}" via index.ts, not "${depFile}"`);
            }
          } else if (!(rel.includes('/tests/') && targetRel.startsWith('tests/fixtures/'))) {
            errors.push(`${rel}: submodule cannot import "${targetRel}"`);
          }
        }
      }
    }
  }
}

function checkContractPurity(rootDir, errors) {
  const contractPath = path.join(rootDir, 'backend', 'contract.ts');
  if (!fs.existsSync(contractPath)) return;

  const visited = new Set();
  const queue = [contractPath];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);

    const rel = path.relative(rootDir, cur).split(path.sep).join('/');
    if (/\.(route|service|repo)\.(ts|js|mjs)$/.test(rel)) {
      errors.push(`backend/contract.ts: pure contract graph must not reach "${rel}"`);
    }

    const src = fs.readFileSync(cur, 'utf8');
    for (const spec of extractImports(src)) {
      if (spec === 'hono' || spec.startsWith('hono/') || spec.startsWith('cloudflare:') || spec.startsWith('@cloudflare/')) {
        errors.push(`backend/contract.ts: pure contract graph (${rel}) must not import "${spec}"`);
        continue;
      }
      if (spec.startsWith('.')) {
        const resolved = resolveRelativeImport(cur, spec);
        if (resolved) queue.push(resolved);
      }
    }
  }
}

function checkFileNaming(rootDir, errors) {
  for (const side of ['backend', 'web-app-frontend']) {
    const sideDir = path.join(rootDir, side);
    if (!fs.existsSync(sideDir)) continue;
    const files = walkFiles(sideDir, (_f, n) => /\.(ts|tsx|mjs|css)$/.test(n));
    for (const file of files) {
      const rel = path.relative(rootDir, file).split(path.sep).join('/');
      const base = path.basename(file);
      if (base.endsWith('.tsx')) {
        const inUi = rel.includes('/components/ui/');
        const isAllowed =
          base === 'index.tsx' ||
          rel === 'web-app-frontend/core/main.tsx' ||
          /^[A-Z][A-Za-z0-9]*\.tsx$/.test(base) ||
          /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:test|e2e|spec)\.tsx$/.test(base) ||
          (inUi && /^[a-z0-9]+(?:-[a-z0-9]+)*\.tsx$/.test(base));
        if (!isAllowed) {
          errors.push(`${rel}: .tsx component filename must be PascalCase.tsx (or kebab-case in components/ui/)`);
        }
      } else {
        const ok = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+)*\.(ts|mjs|css)$/.test(base);
        if (!ok) {
          errors.push(`${rel}: filename must be kebab-case`);
        }
      }
    }
  }
}

function checkMigrations(rootDir, errors) {
  const migDir = path.join(rootDir, 'backend', 'db', 'migrations');
  if (!fs.existsSync(migDir)) return;

  const beModulesDir = path.join(rootDir, 'backend', 'modules');
  const existingMods = fs.existsSync(beModulesDir)
    ? fs.readdirSync(beModulesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : [];
  const sharedPrefixes = ['core', 'shared', 'auth', 'account', 'file-upload', 'team-workspace', 'notifications'];

  let lockedFiles = null;
  const lockPath = path.join(rootDir, 'shared.lock.json');
  if (fs.existsSync(lockPath)) {
    try {
      const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      if (lock?.files) lockedFiles = new Set(Object.keys(lock.files));
    } catch {
      // handled by check-shared
    }
  }

  const files = fs.readdirSync(migDir).filter((n) => n.endsWith('.sql')).sort();
  for (const name of files) {
    const m = name.match(/^(\d{4})_([a-z0-9-]+)\.sql$/);
    if (!m) {
      errors.push(`backend/db/migrations/${name}: filename must match NNNN_<module>-<name>.sql (kebab-case)`);
      continue;
    }
    const num = Number(m[1]);
    const rest = m[2];
    if (!rest.includes('-')) {
      errors.push(`backend/db/migrations/${name}: must include "<module>-<name>"`);
      continue;
    }

    const isSharedRange = num >= 1 && num <= 99;
    const validMods = isSharedRange ? new Set([...existingMods, ...sharedPrefixes]) : new Set(existingMods);
    const hasValidPrefix = [...validMods].some((mod) => rest.startsWith(`${mod}-`));
    if (!hasValidPrefix) {
      errors.push(`backend/db/migrations/${name}: module prefix does not match any existing module in backend/modules/`);
    }

    if (lockedFiles) {
      const rel = `backend/db/migrations/${name}`;
      if (lockedFiles.has(rel) && !isSharedRange) {
        errors.push(`${rel}: shared migration must be in range 0001-0099`);
      } else if (!lockedFiles.has(rel) && isSharedRange) {
        errors.push(`${rel}: project/template migration must be >= 0100 (0001-0099 is reserved for shared)`);
      }
    }
  }
}

function checkRepoSqlSafety(rootDir, errors) {
  const beDir = path.join(rootDir, 'backend');
  if (!fs.existsSync(beDir)) return;
  const repoFiles = walkFiles(beDir, (_f, n) => /\.repo\.(ts|js|mjs)$/.test(n));
  for (const file of repoFiles) {
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/\/\/\s*sql-safe:\s*\S/.test(line)) continue;
      if (/^\s*\/\//.test(line)) continue;
      if (/\bLIKE\b/i.test(line) && /['"`]/.test(line)) {
        errors.push(`${rel}:${i + 1}: avoid LIKE on D1 (use instr() or add "// sql-safe: <reason>")`);
      }
      if (
        /\b(?:SELECT|INSERT|UPDATE|DELETE)\b/i.test(line) &&
        (/\$\{/.test(line) || /['"`]\s*\+\s*[a-zA-Z_$]/.test(line) || /[a-zA-Z_$]\s*\+\s*['"`]/.test(line))
      ) {
        errors.push(`${rel}:${i + 1}: SQL string concatenation/interpolation forbidden (use bound params or "// sql-safe: <reason>")`);
      }
    }
  }
}

function checkRouteValidation(rootDir, errors) {
  const beDir = path.join(rootDir, 'backend');
  if (!fs.existsSync(beDir)) return;
  const routeFiles = walkFiles(beDir, (_f, n) => /\.route\.(ts|js|mjs)$/.test(n));
  for (const file of routeFiles) {
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    const raw = fs.readFileSync(file, 'utf8');
    const clean = stripCommentsPreserveLines(raw);
    const lines = clean.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (/\bc\.req\.(?:json|parseBody)\s*\(/.test(lines[i])) {
        errors.push(`${rel}:${i + 1}: route must use validate(schema) instead of direct c.req.json()/parseBody()`);
      }
    }
    // Also check if .post/.put/.patch reads c.req.query without validate
    const mutatingCalls = clean.matchAll(/\.(post|put|patch)\s*\(([^)]*)\)/g);
    for (const m of mutatingCalls) {
      const args = m[2];
      // If it's a single-line route registration with inline handler and no validate/zValidator
      if (args.includes('=>') && !/\b(?:validate|zValidator)\s*\(/.test(args) && /c\.req\./.test(args)) {
        errors.push(`${rel}: .${m[1]}() route reading request data must use validate(schema)`);
      }
    }
  }
}

export function checkStructure(rootDir) {
  const errors = [];
  const warnings = [];

  checkDenyDeps(rootDir, errors);
  checkModuleCompleteness(rootDir, errors, warnings);
  checkBoundaries(rootDir, errors);
  checkContractPurity(rootDir, errors);
  checkFileNaming(rootDir, errors);
  checkMigrations(rootDir, errors);
  checkRepoSqlSafety(rootDir, errors);
  checkRouteValidation(rootDir, errors);

  return { ok: errors.length === 0, errors, warnings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { root } = parseCliArgs(process.argv.slice(2));
  const res = checkStructure(root);
  for (const w of res.warnings) console.warn(`WARN: ${w}`);
  for (const e of res.errors) console.error(`ERROR: ${e}`);
  if (res.ok) {
    console.log('check-structure: OK');
    process.exit(0);
  } else {
    console.error(`check-structure: ${res.errors.length} error(s)`);
    process.exit(1);
  }
}
