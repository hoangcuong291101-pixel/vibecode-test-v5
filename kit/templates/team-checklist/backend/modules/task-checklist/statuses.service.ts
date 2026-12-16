import { BusinessError } from '../../core/errors';
import { parseId } from '../../core/helpers/validation';
import type { Access } from '../team-workspace/index';
import * as repository from './statuses.repo';
import { normalise } from '../../core/utils/text';
import { INVALID_STATUS } from './statuses.schema';
import type { CreateStatusInput, UpdateStatusInput } from './statuses.schema';
import { requirePermission } from './task-access.service';

const NOT_FOUND = 'Không tìm thấy trạng thái.';
const DUPLICATE = 'Đã có trạng thái tên này.';

export async function listStatuses(access: Access) {
  const statuses = await repository.listStatuses(access.db, access.workspaceId);
  const items = access.role === 'member' ? statuses.map(status => ({ ...status, usage: 0 })) : statuses;
  return { items };
}

async function existingStatus(access: Access, id: number) {
  const status = await repository.findStatus(access.db, access.workspaceId, id);
  if (!status) throw new BusinessError(404, NOT_FOUND);
  return status;
}

function checkDuplicate(caught: unknown): never {
  if (caught instanceof Error && caught.message.includes('workspace_statuses.workspace_id, workspace_statuses.name_key')) {
    throw new BusinessError(409, DUPLICATE);
  }
  throw caught;
}

export async function createStatus(access: Access, parse: () => CreateStatusInput) {
  requirePermission(access, 'status.manage');
  const input = parse();
  const id = await repository.insertStatus(access.db, access.workspaceId, input, normalise(input.name)).catch(checkDuplicate);
  if (id === null) throw new BusinessError(409, 'Nhóm đã có tối đa 20 trạng thái.');
  return existingStatus(access, id);
}

export async function updateStatus(access: Access, rawId: string, parse: () => UpdateStatusInput) {
  requirePermission(access, 'status.manage');
  const input = parse();
  const current = await existingStatus(access, parseId(rawId, NOT_FOUND));
  await repository.updateStatus(access.db, access.workspaceId, current.id, input, input.name ? normalise(input.name) : null, input.isDefault === true).catch(checkDuplicate);
  return existingStatus(access, current.id);
}

export async function deleteStatus(access: Access, rawId: string) {
  requirePermission(access, 'status.manage');
  const status = await existingStatus(access, parseId(rawId, NOT_FOUND));
  if (!(await repository.deleteUnusedStatus(access.db, access.workspaceId, status.id))) {
    const current = await existingStatus(access, status.id);
    throw new BusinessError(409, current.isDefault
      ? 'Hãy chọn trạng thái mặc định khác trước khi xoá.'
      : 'Trạng thái này đang được dùng.');
  }
}

export async function taskStatus(access: Access, id: number) {
  const status = await repository.findStatus(access.db, access.workspaceId, id);
  if (!status) throw new BusinessError(400, INVALID_STATUS);
  return status;
}
