// Tests that role bodies, skills, and workflows stay in sync between kit/ and both adapters.
// Run: node --test vibecode/kit/tools/adapters.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROLES_DIR = path.join(KIT, 'roles');
const SKILLS_DIR = path.join(KIT, 'skills');
const WORKFLOWS_DIR = path.join(KIT, 'workflows');
const CLAUDE_AGENTS = path.join(KIT, 'adapters', 'claude', 'agents');
const CODEX_AGENTS = path.join(KIT, 'adapters', 'codex', 'agents');
const CLAUDE_SKILLS = path.join(KIT, 'adapters', 'claude', 'skills');
const CODEX_SKILLS = path.join(KIT, 'adapters', 'codex', 'skills');
const ROLES_JSON = path.join(KIT, 'adapters', 'claude', 'hooks', 'roles.json');

const EXPECTED_ROLES = ['builder', 'designer', 'planner', 'reviewer'];
const EXPECTED_SKILLS = ['build', 'clarify', 'design', 'release', 'review'];
const EXPECTED_WORKFLOWS = ['bat-dau', 'dua-len-mang', 'lam', 'sua-loi', 'thiet-ke'];

function stripFrontmatter(text) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
}

function stripAdapterIntro(text, role) {
  const prefix = `You are the ${role} subagent of the Vibecode kit. The kit root is kit/; links in this text are relative to kit/roles/.\n\n`;
  assert.ok(text.startsWith(prefix), `Missing adapter intro line for ${role}`);
  return text.slice(prefix.length);
}

function readCodexBody(tomlText, role) {
  const m = tomlText.match(/developer_instructions\s*=\s*'''\r?\n([\s\S]*?)\r?\n'''/);
  assert.ok(m, `Missing developer_instructions in codex agent ${role}.toml`);
  return m[1].replace(/\r\n/g, '\n');
}

test('4 roles have identical bodies across kit/roles/, claude/agents/, codex/agents/, and roles.json', () => {
  const roleIds = fs.readdirSync(ROLES_DIR)
    .filter((f) => f.endsWith('.md') && f !== 'INDEX.md')
    .map((f) => f.replace(/\.md$/, ''))
    .sort();

  assert.deepEqual(roleIds, EXPECTED_ROLES);

  const claudeIds = fs.readdirSync(CLAUDE_AGENTS)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();
  const codexIds = fs.readdirSync(CODEX_AGENTS)
    .filter((f) => f.endsWith('.toml'))
    .map((f) => f.replace(/\.toml$/, ''))
    .sort();
  const hookRoleIds = JSON.parse(fs.readFileSync(ROLES_JSON, 'utf8')).slice().sort();

  assert.deepEqual(claudeIds, roleIds);
  assert.deepEqual(codexIds, roleIds);
  assert.deepEqual(hookRoleIds, roleIds);

  for (const role of roleIds) {
    const expected = stripFrontmatter(fs.readFileSync(path.join(ROLES_DIR, `${role}.md`), 'utf8'))
      .replace(/\r\n/g, '\n')
      .trim();

    const claudeRaw = stripFrontmatter(fs.readFileSync(path.join(CLAUDE_AGENTS, `${role}.md`), 'utf8'))
      .replace(/\r\n/g, '\n');
    const claudeBody = stripAdapterIntro(claudeRaw, role).trim();

    const codexRaw = readCodexBody(fs.readFileSync(path.join(CODEX_AGENTS, `${role}.toml`), 'utf8'), role);
    const codexBody = stripAdapterIntro(codexRaw, role).trim();

    assert.equal(claudeBody, expected, `Claude agent ${role}.md body differs from kit/roles/${role}.md`);
    assert.equal(codexBody, expected, `Codex agent ${role}.toml body differs from kit/roles/${role}.md`);
  }
});

test('claude and codex adapters ship the 5 skills and 5 workflows in sync with kit/', () => {
  const listDirs = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const kitSkills = listDirs(SKILLS_DIR);
  const kitWorkflows = fs.readdirSync(WORKFLOWS_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();

  assert.deepEqual(kitSkills, EXPECTED_SKILLS);
  assert.deepEqual(kitWorkflows, EXPECTED_WORKFLOWS);

  const expectedAdapterDirs = [...EXPECTED_SKILLS, ...EXPECTED_WORKFLOWS].sort();
  assert.deepEqual(listDirs(CLAUDE_SKILLS), expectedAdapterDirs);
  assert.deepEqual(listDirs(CODEX_SKILLS), expectedAdapterDirs);

  for (const skill of EXPECTED_SKILLS) {
    const srcFiles = fs.readdirSync(path.join(SKILLS_DIR, skill)).filter((f) => f.endsWith('.md')).sort();
    for (const adapterDir of [CLAUDE_SKILLS, CODEX_SKILLS]) {
      const dstFiles = fs.readdirSync(path.join(adapterDir, skill)).filter((f) => f.endsWith('.md')).sort();
      assert.deepEqual(dstFiles, srcFiles, `Mismatch in ${adapterDir}/${skill}`);
      for (const f of srcFiles) {
        assert.equal(
          fs.readFileSync(path.join(adapterDir, skill, f), 'utf8'),
          fs.readFileSync(path.join(SKILLS_DIR, skill, f), 'utf8'),
          `Content mismatch in ${adapterDir}/${skill}/${f}`,
        );
      }
    }
  }
});
