#!/usr/bin/env node
// gen-index.mjs: Sinh tự động shared/INDEX.md, templates/INDEX.md và preview/catalog.js.
//
// Cách dùng:
//   node vibecode/kit/tools/gen-index.mjs [--kit <kit-dir>]
//   node vibecode/kit/tools/gen-index.mjs --check [--kit <kit-dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_KIT = path.resolve(__dirname, '..');

const PREFERRED_TEMPLATE_ORDER = [
  'starter',
  'team-checklist',
  'timesheet',
  'cashbook',
  'hr-management',
  'inventory',
];

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function listDirs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
}

function readModuleSpecMeta(baseDir, modName, kind = 'modules') {
  let purpose = '';
  const needs = new Set();

  for (const side of ['backend', 'web-app-frontend']) {
    const specPath = path.join(baseDir, side, kind, modName, 'SPEC.md');
    if (!fs.existsSync(specPath)) continue;
    const lines = fs.readFileSync(specPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!purpose) {
        const titleMatch = /^#\s+[^:]+:\s*(.+)$/.exec(line.trim());
        if (titleMatch) purpose = titleMatch[1].trim();
      }
      const needsMatch = /^\s*needs\s*:\s*(.+)$/i.exec(line);
      if (needsMatch) {
        for (const item of needsMatch[1].split(',')) {
          const clean = item.trim();
          if (clean && clean !== '-' && clean !== '–') needs.add(clean);
        }
      }
    }
  }

  return {
    purpose: purpose || '—',
    needs: [...needs],
  };
}

function listTemplateIds(templatesDir) {
  const dirs = listDirs(templatesDir).filter((name) =>
    fs.existsSync(path.join(templatesDir, name, 'template.json'))
  );
  const rank = new Map(PREFERRED_TEMPLATE_ORDER.map((id, i) => [id, i]));
  return dirs.sort((a, b) => {
    const ra = rank.has(a) ? rank.get(a) : 999;
    const rb = rank.has(b) ? rank.get(b) : 999;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
}

function getTemplateSharedUsage(templateDir, meta) {
  const lock = readJsonSafe(path.join(templateDir, 'shared.lock.json'));
  if (Array.isArray(lock?.items)) {
    return new Set(lock.items);
  }
  // Fallback an toàn cho template chưa chuyển sang cấu trúc mới
  return new Set(meta?.modules ?? []);
}

function getTemplateModules(templateDir, meta) {
  const beMods = listDirs(path.join(templateDir, 'backend', 'modules'));
  const feMods = listDirs(path.join(templateDir, 'web-app-frontend', 'modules'));
  const combined = [...new Set([...beMods, ...feMods])].sort();
  if (combined.length > 0) {
    return combined.map((name) => ({
      name,
      sides: [
        ...(beMods.includes(name) ? ['BE'] : []),
        ...(feMods.includes(name) ? ['FE'] : []),
      ],
      ...readModuleSpecMeta(templateDir, name, 'modules'),
    }));
  }

  // Fallback an toàn cho template chưa chuyển sang cấu trúc mới (chưa có backend/modules/)
  const legacyBeMods = listDirs(path.join(templateDir, 'be', 'modules'));
  if (legacyBeMods.length > 0) {
    return legacyBeMods.map((name) => ({
      name,
      sides: ['legacy'],
      purpose: '—',
      needs: [],
    }));
  }

  if (Array.isArray(meta?.modules) && meta.modules.length > 0) {
    return meta.modules.map((name) => ({
      name,
      sides: ['template.json'],
      purpose: '—',
      needs: [],
    }));
  }

  return [];
}

function getTemplateSubmodules(templateDir) {
  const beSubs = listDirs(path.join(templateDir, 'backend', 'submodules'));
  const feSubs = listDirs(path.join(templateDir, 'web-app-frontend', 'submodules'));
  const combined = [...new Set([...beSubs, ...feSubs])].sort();
  return combined.map((name) => ({
    name,
    ...readModuleSpecMeta(templateDir, name, 'submodules'),
  }));
}

export function buildSharedIndex(kitDir) {
  const sharedDir = path.join(kitDir, 'shared');
  const templatesDir = path.join(kitDir, 'templates');
  const templateIds = listTemplateIds(templatesDir);

  const templateUsage = new Map();
  for (const id of templateIds) {
    const tDir = path.join(templatesDir, id);
    const meta = readJsonSafe(path.join(tDir, 'template.json'));
    templateUsage.set(id, getTemplateSharedUsage(tDir, meta));
  }

  const beSharedMods = listDirs(path.join(sharedDir, 'backend', 'modules'));
  const feSharedMods = listDirs(path.join(sharedDir, 'web-app-frontend', 'modules'));
  const sharedMods = [...new Set([...beSharedMods, ...feSharedMods])].sort();

  const lines = [
    '<!-- Tự động sinh bởi kit/tools/gen-index.mjs. Không sửa tay. -->',
    '# INDEX: Phần dùng chung (`shared/`)',
    '',
    '## Danh sách mục shared',
    '',
    '| Mục | Mô tả | Needs | Template đang dùng |',
    '|---|---|---|---|',
  ];

  const coreUsers = templateIds.filter((id) => templateUsage.get(id)?.has('core'));
  lines.push(
    `| \`core\` | Hạ tầng lõi (\`root/\`, \`tooling/\`, \`tests/\`, \`backend/core/\`, \`web-app-frontend/core/\`) | — | ${coreUsers.length ? coreUsers.join(', ') : '—'} |`
  );

  for (const mod of sharedMods) {
    const meta = readModuleSpecMeta(sharedDir, mod, 'modules');
    const needsStr = meta.needs.length ? meta.needs.join(', ') : '—';
    const users = templateIds.filter((id) => templateUsage.get(id)?.has(mod));
    const usersStr = users.length ? users.join(', ') : '—';
    lines.push(`| \`${mod}\` | ${meta.purpose} | ${needsStr} | ${usersStr} |`);
  }

  lines.push('');
  return lines.join('\n');
}

export function buildTemplatesIndex(kitDir) {
  const templatesDir = path.join(kitDir, 'templates');
  const templateIds = listTemplateIds(templatesDir);

  const lines = [
    '<!-- Tự động sinh bởi kit/tools/gen-index.mjs. Không sửa tay. -->',
    '# INDEX: Các template (`templates/`)',
    '',
  ];

  for (const id of templateIds) {
    const tDir = path.join(templatesDir, id);
    const meta = readJsonSafe(path.join(tDir, 'template.json')) || {};
    const title = meta.titleVi || id;
    lines.push(`## \`${id}\` — ${title}`);
    lines.push('');
    if (meta.descVi) {
      lines.push(meta.descVi);
      lines.push('');
    }

    const mods = getTemplateModules(tDir, meta);
    if (mods.length === 0) {
      lines.push('- Module: *(không có)*');
    } else {
      lines.push('| Module | Phía | Mô tả | Needs |');
      lines.push('|---|---|---|---|');
      for (const m of mods) {
        const needsStr = m.needs.length ? m.needs.join(', ') : '—';
        lines.push(`| \`${m.name}\` | ${m.sides.join('+')} | ${m.purpose} | ${needsStr} |`);
      }
    }

    const subs = getTemplateSubmodules(tDir);
    if (subs.length > 0) {
      lines.push('');
      lines.push(`- Submodules: ${subs.map((s) => `\`${s.name}\``).join(', ')}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}

export function buildPreviewCatalog(kitDir) {
  const templatesDir = path.join(kitDir, 'templates');
  const templateIds = listTemplateIds(templatesDir);
  const templates = [];

  for (const id of templateIds) {
    const meta = readJsonSafe(path.join(templatesDir, id, 'template.json'));
    if (!meta) continue;
    const entryId = meta.id || id;
    const hasAuth = meta.hasAuth !== undefined ? Boolean(meta.hasAuth) : Boolean(meta.demo);

    let pages;
    if (Array.isArray(meta.pages) && meta.pages.length > 0) {
      pages = meta.pages;
    } else if (entryId === 'starter') {
      pages = [
        {
          id: 'home',
          titleVi: 'Trang chủ',
          file: 'pages/starter/home.html',
          cover: true,
        },
      ];
    } else {
      pages = [
        {
          id: 'sketch',
          titleVi: 'Bản xem thử',
          file: `pages/${entryId}/index.html`,
          cover: true,
        },
      ];
    }

    const entry = {
      id: entryId,
      titleVi: meta.titleVi || entryId,
      descVi: meta.descVi || '',
      featuresVi: Array.isArray(meta.featuresVi) ? meta.featuresVi : [],
      chipsVi: Array.isArray(meta.chipsVi) ? meta.chipsVi : [],
      code: `VIBECODE-3 | template:${entryId}`,
      hasAuth,
      ...(meta.demo ? { demo: meta.demo } : {}),
      pages,
    };
    templates.push(entry);
  }

  const payload = { templates };
  return (
    '// Template catalog for vibecode/kit/preview/index.html.\n' +
    `window.VIBE_CATALOG = ${JSON.stringify(payload, null, 2)};\n`
  );
}

export function generateIndexes({ kitDir = DEFAULT_KIT, check = false } = {}) {
  const targets = [
    {
      path: path.join(kitDir, 'shared', 'INDEX.md'),
      content: buildSharedIndex(kitDir),
    },
    {
      path: path.join(kitDir, 'templates', 'INDEX.md'),
      content: buildTemplatesIndex(kitDir),
    },
    {
      path: path.join(kitDir, 'preview', 'catalog.js'),
      content: buildPreviewCatalog(kitDir),
    },
  ];

  const stale = [];
  for (const t of targets) {
    const current = fs.existsSync(t.path) ? fs.readFileSync(t.path, 'utf8') : null;
    if (current !== t.content) {
      stale.push(path.relative(kitDir, t.path));
      if (!check) {
        fs.mkdirSync(path.dirname(t.path), { recursive: true });
        fs.writeFileSync(t.path, t.content, 'utf8');
      }
    }
  }

  return {
    ok: check ? stale.length === 0 : true,
    stale,
    targets: targets.map((t) => t.path),
  };
}

function printUsage() {
  console.log(`Cách dùng:
  gen-index.mjs [--kit <kit-dir>]
  gen-index.mjs --check [--kit <kit-dir>]`);
}

function parseArgs(argv) {
  const args = { check: false, kit: DEFAULT_KIT, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--check') args.check = true;
    else if (a === '--kit') {
      if (i + 1 >= argv.length) {
        console.error('Thiếu giá trị sau --kit.');
        process.exit(1);
      }
      args.kit = path.resolve(argv[++i]);
    } else {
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
  const res = generateIndexes({ kitDir: args.kit, check: args.check });
  if (args.check) {
    if (res.ok) {
      console.log('gen-index: OK (shared/INDEX.md, templates/INDEX.md, preview/catalog.js khớp)');
      process.exit(0);
    } else {
      console.error(`gen-index: các tệp sau chưa khớp hoặc còn cũ: ${res.stale.join(', ')}`);
      process.exit(1);
    }
  } else {
    console.log(
      res.stale.length > 0
        ? `Đã cập nhật: ${res.stale.join(', ')}`
        : 'Tất cả tệp index đã mới nhất.'
    );
    process.exit(0);
  }
}
