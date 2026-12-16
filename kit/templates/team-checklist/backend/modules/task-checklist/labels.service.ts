// LAYER 3 · services: labels (coloured tags) of a workspace.
import { normalise } from '../../core/utils/text';
import { BusinessError } from '../../core/errors';
import * as labelsRepository from './labels.repo';
import type { Label } from './labels.repo';
import type { Access } from '../team-workspace/index';
import { parseId } from '../../core/helpers/validation';
import type { CreateLabelInput, UpdateLabelInput } from './labels.schema';
import { assignedOnly } from './task-access.service';
import { requirePermission } from './task-access.service';

const MAX_LABELS = 50;
const NOT_FOUND = 'Không tìm thấy nhãn này.';
export async function listLabels(access: Access): Promise<{ items: Label[] }> {
  return { items: await labelsRepository.listLabels(access.db, access.workspaceId, assignedOnly(access)) };
}

async function loadLabel(access: Access, rawId: string): Promise<Label> {
  const label = await labelsRepository.findLabel(access.db, access.workspaceId, parseId(rawId, NOT_FOUND));
  if (!label) throw new BusinessError(404, NOT_FOUND);
  return label;
}

async function checkNameFree(access: Access, name: string, exceptId: number): Promise<string> {
  const nameKey = normalise(name);
  if (await labelsRepository.labelKeyTaken(access.db, access.workspaceId, nameKey, exceptId)) {
    throw new BusinessError(400, 'Đã có nhãn tên này.');
  }
  return nameKey;
}

export async function createLabel(access: Access, parse: () => CreateLabelInput): Promise<Label> {
  requirePermission(access, 'label.create');
  const { name, color } = parse();
  const nameKey = await checkNameFree(access, name, 0);
  if ((await labelsRepository.countLabels(access.db, access.workspaceId)) >= MAX_LABELS) {
    throw new BusinessError(400, 'Nhóm đã có tối đa 50 nhãn.');
  }
  const now = new Date().toISOString();
  const id = await labelsRepository.insertLabel(access.db, access.workspaceId, { name, nameKey, color, now });
  return loadLabel(access, String(id));
}

export async function updateLabel(access: Access, rawId: string, parse: () => UpdateLabelInput): Promise<Label> {
  requirePermission(access, 'label.edit');
  const label = await loadLabel(access, rawId);
  const input = parse();
  const name = input.name ?? label.name;
  const color = input.color ?? label.color;
  const nameKey = await checkNameFree(access, name, label.id);
  await labelsRepository.updateLabel(access.db, label.id, { name, nameKey, color, now: new Date().toISOString() });
  return loadLabel(access, rawId);
}

export async function deleteLabel(access: Access, rawId: string): Promise<void> {
  requirePermission(access, 'label.delete');
  const label = await loadLabel(access, rawId);
  await labelsRepository.deleteLabel(access.db, label.id);
}
