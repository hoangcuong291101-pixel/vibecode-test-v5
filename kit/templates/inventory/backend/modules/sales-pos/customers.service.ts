import { BusinessError } from '../../core/errors';
import { requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { normalise } from '../../core/utils/text';
import type { CreateCustomerInput, UpdateCustomerInput } from './customers.schema';
import {
  deleteCustomerRow,
  findCustomerById,
  findCustomerByPhone,
  insertCustomer,
  listCustomers,
  listRecentCustomerOrders,
  updateCustomerRow,
} from './customers.repo';

const buildSearchText = (name: string, phone: string) => normalise(`${name} ${phone}`);

export async function listAllCustomers(
  db: D1Database,
  workspaceId: number,
  opts: { q: string; sort: 'spent' | 'recent' | 'name'; page: number; pageSize: number },
) {
  const res = await listCustomers(db, workspaceId, {
    ...opts,
    q: normalise(opts.q.trim()),
  });
  return { items: res.items, page: opts.page, pageSize: opts.pageSize, total: res.total };
}

export async function getCustomer(db: D1Database, workspaceId: number, id: number) {
  const c = await findCustomerById(db, workspaceId, id);
  if (!c) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  const recentOrders = await listRecentCustomerOrders(db, workspaceId, id);
  return { ...c, recentOrders };
}

export async function createNewCustomer(
  db: D1Database,
  workspaceId: number,
  userId: number,
  input: CreateCustomerInput,
) {
  if (input.phone) {
    const dup = await findCustomerByPhone(db, workspaceId, input.phone);
    if (dup) throw new BusinessError(409, `Số điện thoại đã có ở khách hàng ${dup.name}.`);
  }
  const now = new Date().toISOString();
  const id = await insertCustomer(db, workspaceId, {
    name: input.name,
    phone: input.phone,
    note: input.note,
    searchText: buildSearchText(input.name, input.phone),
    createdBy: userId,
    now,
  });
  if (id === null) {
    const dup = await findCustomerByPhone(db, workspaceId, input.phone);
    throw new BusinessError(409, `Số điện thoại đã có ở khách hàng ${dup?.name ?? 'khác'}.`);
  }
  return (await findCustomerById(db, workspaceId, id))!;
}

export async function updateCustomer(
  db: D1Database,
  workspaceId: number,
  id: number,
  input: UpdateCustomerInput,
) {
  const existing = await findCustomerById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  const merged = {
    name: input.name ?? existing.name,
    phone: input.phone ?? existing.phone,
    note: input.note ?? existing.note,
  };
  if (merged.phone) {
    const dup = await findCustomerByPhone(db, workspaceId, merged.phone);
    if (dup && dup.id !== id) {
      throw new BusinessError(409, `Số điện thoại đã có ở khách hàng ${dup.name}.`);
    }
  }
  const ok = await updateCustomerRow(db, workspaceId, id, {
    ...merged,
    searchText: buildSearchText(merged.name, merged.phone),
    now: new Date().toISOString(),
  });
  if (!ok) {
    const dup = await findCustomerByPhone(db, workspaceId, merged.phone);
    throw new BusinessError(409, `Số điện thoại đã có ở khách hàng ${dup?.name ?? 'khác'}.`);
  }
  return (await findCustomerById(db, workspaceId, id))!;
}

export async function removeCustomer(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  requirePermission(role, 'customer.delete');
  const existing = await findCustomerById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  try {
    await deleteCustomerRow(db, workspaceId, id);
  } catch (err) {
    if (err instanceof Error && err.message.includes('FOREIGN KEY')) {
      throw new BusinessError(409, 'Khách hàng đã có đơn, không xoá được.');
    }
    throw err;
  }
}
