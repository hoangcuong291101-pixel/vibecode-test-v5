import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import { hrApi, uploadWorkspaceFile, type Department, type EmployeeItem } from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import EmptyState from '../../../core/components/EmptyState';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../../core/components/ui/sheet';
import TextField from '../../../core/components/TextField';
import { InitialsAvatar, TintChip } from '../../../core/components/TintChip';
import { navigate } from '../../../core/router';
import { isAdminRole, type Role } from '../../../core/hr-roles';
import {
  CONTRACT_TYPE_LABELS,
  EMPLOYEE_STATUS_LABELS,
  formatVnd,
  formatVnDate,
  todayVn,
} from '../../recruiting/index';
import { cn } from '../../../core/lib/utils';

export function PeopleListScreen({ workspaceId, role }: { workspaceId: number; role: Role }) {
  const [items, setItems] = useState<EmployeeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async () => {
    const [eRes, dRes] = await Promise.all([
      hrApi.listEmployees(workspaceId, {
        departmentId: departmentId || undefined,
        status: status !== 'all' ? status : undefined,
        q: q || undefined,
      }),
      hrApi.listDepartments(workspaceId),
    ]);
    setItems(eRes.items);
    setTotal(eRes.total);
    setDepartments(dRes.items);
  }, [workspaceId, departmentId, status, q]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 data-test="people-title" className="text-[28px] font-semibold">Nhân sự</h1>
          <p className="mt-1 text-sm text-muted-foreground">{total} nhân sự</p>
        </div>
        {isAdminRole(role) && (
          <div className="flex items-center gap-2">
            <Button data-test="people-xuat-csv" variant="outline" onClick={() => window.open('/api/exports/employees.csv', '_blank')}>
              <Download className="size-4" aria-hidden="true" />
              <span>Xuất CSV</span>
            </Button>
            <Button onClick={() => setSheetOpen(true)} data-test="people-add-button">
              <Plus className="size-4" aria-hidden="true" />
              <span>Thêm nhân sự</span>
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <input data-test="people-tim-ten-chuc-danh"
            type="search"
            placeholder="Tìm tên, chức danh..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface pr-8 pl-3 text-sm"
          />
          <Search className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        </div>
        <select aria-label="Lọc theo phòng ban" data-test="people-tat-ca-phong-ban"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface px-3 text-sm"
        >
          <option value="">Tất cả phòng ban</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select aria-label="Lọc theo trạng thái" data-test="people-tat-ca-trang-thai"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface px-3 text-sm"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang làm</option>
          <option value="probation">Thử việc</option>
          <option value="left">Đã nghỉ</option>
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState title="Chưa có nhân sự. Bấm Thêm nhân sự hoặc chuyển ứng viên đã nhận việc." />
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {items.map((emp) => (
            <div
              key={emp.id}
              data-test="employee-row"
              data-id={emp.id}
              onClick={() => navigate(`/people/${emp.id}`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/people/${emp.id}`); } }}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-hover"
            >
              <div className="flex items-center gap-3.5">
                <InitialsAvatar name={emp.fullName} />
                <div>
                  <p className="text-base font-medium">{emp.fullName}</p>
                  <p className="text-sm text-muted-foreground">{emp.title}</p>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                <p>{emp.workLocation || 'Văn phòng chính'}</p>
                <p>Vào làm {formatVnDate(emp.startDate)}</p>
              </div>
              <div className="flex items-center gap-2">
                {emp.status !== 'active' && (
                  <TintChip color={emp.status === 'probation' ? 'orange' : 'gray'}>
                    {EMPLOYEE_STATUS_LABELS[emp.status]}
                  </TintChip>
                )}
                <TintChip color={emp.departmentColor}>{emp.departmentName}</TintChip>
              </div>
            </div>
          ))}
        </Card>
      )}

      <EmployeeFormSheet
        workspaceId={workspaceId}
        departments={departments}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onSaved={load}
      />
    </div>
  );
}

export function PersonDetailScreen({
  workspaceId,
  employeeId,
  role,
}: {
  workspaceId: number;
  employeeId: number;
  role: Role;
}) {
  const [emp, setEmp] = useState<EmployeeItem | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [tab, setTab] = useState<'personal' | 'work' | 'docs'>('personal');
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    const [eRes, dRes] = await Promise.all([
      hrApi.getEmployee(workspaceId, employeeId),
      hrApi.listDepartments(workspaceId),
    ]);
    setEmp(eRes);
    setDepartments(dRes.items);
  }, [workspaceId, employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!emp) return <p className="text-sm text-muted-foreground">Đang tải hồ sơ nhân sự…</p>;

  const admin = isAdminRole(role);

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <InitialsAvatar name={emp.fullName} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold">{emp.fullName}</h1>
                <TintChip color={emp.departmentColor}>{emp.departmentName}</TintChip>
                <TintChip color={emp.status === 'active' ? 'green' : emp.status === 'probation' ? 'orange' : 'gray'}>
                  {EMPLOYEE_STATUS_LABELS[emp.status]}
                </TintChip>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{emp.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {emp.candidateId && (
              <Button data-test="people-ho-so-ung-tuyen" variant="outline" onClick={() => navigate(`/candidates/${emp.candidateId}`)}>
                Hồ sơ ứng tuyển
              </Button>
            )}
            {admin && (
              <Button data-test="people-sua-ho-so" onClick={() => setEditOpen(true)}>Sửa hồ sơ</Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex gap-5 border-b border-border">
          {[
            ['personal', 'Thông tin cá nhân'],
            ['work', 'Công việc'],
            ['docs', `Tài liệu (${emp.files?.length ?? 0})`],
          ].map(([k, label]) => (
            <button data-test="people-tab"
              key={k}
              type="button"
              onClick={() => setTab(k as 'personal' | 'work' | 'docs')}
              className={cn(
                'pb-2.5 text-sm font-medium',
                tab === k ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-primary)]' : 'text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'personal' && (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Họ tên</dt><dd className="font-medium">{emp.fullName}</dd></div>
            <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium">{emp.email ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Số điện thoại</dt><dd className="font-medium">{emp.phone ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Địa chỉ</dt><dd className="font-medium">{emp.address ?? '—'}</dd></div>
            {admin && (
              <>
                <div><dt className="text-muted-foreground">Ngày sinh</dt><dd className="font-medium">{emp.dateOfBirth ? formatVnDate(emp.dateOfBirth) : '—'}</dd></div>
                <div><dt className="text-muted-foreground">Số CCCD</dt><dd className="font-medium">{emp.idNumber ?? '—'}</dd></div>
              </>
            )}
          </dl>
        )}

        {tab === 'work' && (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Phòng ban</dt><dd className="font-medium">{emp.departmentName}</dd></div>
            <div><dt className="text-muted-foreground">Chức danh</dt><dd className="font-medium">{emp.title}</dd></div>
            <div><dt className="text-muted-foreground">Nơi làm việc</dt><dd className="font-medium">{emp.workLocation ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">Ngày vào làm</dt><dd className="font-medium">{formatVnDate(emp.startDate)}</dd></div>
            <div><dt className="text-muted-foreground">Loại hợp đồng</dt><dd className="font-medium">{CONTRACT_TYPE_LABELS[emp.contractType] ?? emp.contractType}</dd></div>
            <div><dt className="text-muted-foreground">Trạng thái</dt><dd className="font-medium">{EMPLOYEE_STATUS_LABELS[emp.status]}</dd></div>
            {admin && (
              <div><dt className="text-muted-foreground">Lương cơ bản</dt><dd className="font-medium tabular-nums">{emp.baseSalary != null ? formatVnd(emp.baseSalary) : '—'}</dd></div>
            )}
          </dl>
        )}

        {tab === 'docs' && (
          <div className="space-y-4">
            {admin && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-ui)] border border-border px-3 py-1.5 text-sm hover:bg-hover">
                <Upload className="size-4" aria-hidden="true" />
                <span>Tải tài liệu lên</span>
                <input data-test="people-async-2"
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.png"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    await uploadWorkspaceFile(workspaceId, `/employees/${emp.id}/files`, f, { title: f.name });
                    toast.success('Đã tải tài liệu.');
                    load();
                  }}
                />
              </label>
            )}
            <div className="divide-y divide-border">
              {(emp.files ?? []).length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Chưa có tài liệu nào.</p>
              ) : (
                (emp.files ?? []).map((f) => (
                  <div key={f.id} className="flex items-center justify-between py-2.5 text-sm">
                    <a data-test="people-a" href={`${f.url}?download=1`} className="text-[var(--color-primary)] hover:underline">
                      {f.title || f.originalName}
                    </a>
                    {admin && (
                      <button data-test="people-async"
                        type="button"
                        onClick={async () => {
                          await hrApi.deleteFile(workspaceId, f.id);
                          toast.success('Đã xoá tài liệu.');
                          load();
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Card>

      {admin && (
        <EmployeeFormSheet
          workspaceId={workspaceId}
          departments={departments}
          existing={emp}
          open={editOpen}
          onOpenChange={setEditOpen}
          onSaved={load}
        />
      )}
    </div>
  );
}

function EmployeeFormSheet({
  workspaceId,
  departments,
  existing,
  open,
  onOpenChange,
  onSaved,
}: {
  workspaceId: number;
  departments: Department[];
  existing?: EmployeeItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [departmentId, setDepartmentId] = useState(existing ? String(existing.departmentId) : '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [workLocation, setWorkLocation] = useState(existing?.workLocation ?? '');
  const [startDate, setStartDate] = useState(existing?.startDate ?? todayVn());
  const [contractType, setContractType] = useState(existing?.contractType ?? 'fixed_term');
  const [status, setStatus] = useState<'active' | 'probation' | 'left'>(existing?.status ?? 'active');
  const [leftDate, setLeftDate] = useState(existing?.leftDate ?? '');
  const [baseSalary, setBaseSalary] = useState(existing?.baseSalary != null ? String(existing.baseSalary) : '');
  const [idNumber, setIdNumber] = useState(existing?.idNumber ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setFullName(existing.fullName);
      setEmail(existing.email ?? '');
      setPhone(existing.phone ?? '');
      setDepartmentId(String(existing.departmentId));
      setTitle(existing.title);
      setWorkLocation(existing.workLocation ?? '');
      setStartDate(existing.startDate);
      setContractType(existing.contractType);
      setStatus(existing.status);
      setLeftDate(existing.leftDate ?? '');
      setBaseSalary(existing.baseSalary != null ? String(existing.baseSalary) : '');
      setIdNumber(existing.idNumber ?? '');
    } else if (departments[0] && !departmentId) {
      setDepartmentId(String(departments[0].id));
    }
  }, [open, existing, departments, departmentId]);

  async function submit() {
    if (!fullName.trim() || !title.trim()) {
      setError('Vui lòng nhập họ tên và chức danh.');
      return;
    }
    setError('');
    try {
      const payload = {
        fullName: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        departmentId: Number(departmentId),
        title: title.trim(),
        workLocation: workLocation.trim() || null,
        startDate,
        contractType,
        status,
        leftDate: status === 'left' ? leftDate || todayVn() : null,
        baseSalary: baseSalary ? Number(baseSalary) : null,
        idNumber: idNumber.trim() || null,
      };
      if (existing) {
        await hrApi.updateEmployee(workspaceId, existing.id, payload);
        toast.success('Đã lưu hồ sơ.');
      } else {
        await hrApi.createEmployee(workspaceId, payload);
        toast.success('Đã thêm nhân sự.');
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được hồ sơ.');
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[560px]">
        <SheetHeader>
          <SheetTitle>{existing ? 'Sửa hồ sơ nhân sự' : 'Thêm nhân sự'}</SheetTitle>
          <SheetDescription>Thông tin cá nhân, công việc và lương cơ bản.</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          <TextField label="Họ và tên *" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="people-departments-map-d" className="text-sm font-medium">Phòng ban *</label>
              <select id="people-departments-map-d" data-test="people-departments-map-d"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <TextField label="Chức danh *" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Nơi làm việc" value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} />
            <TextField label="Ngày vào làm *" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="people-object-entries-contract-type" className="text-sm font-medium">Loại hợp đồng</label>
              <select id="people-object-entries-contract-type" data-test="people-object-entries-contract-type"
                value={contractType}
                onChange={(e) => setContractType(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {Object.entries(CONTRACT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="people-object-entries-employee-status" className="text-sm font-medium">Trạng thái</label>
              <select id="people-object-entries-employee-status" data-test="people-object-entries-employee-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'probation' | 'left')}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {Object.entries(EMPLOYEE_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {status === 'left' && (
            <TextField label="Ngày nghỉ việc *" type="date" value={leftDate} onChange={(e) => setLeftDate(e.target.value)} />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Lương cơ bản (đồng)" type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
            <TextField label="Số CCCD" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button data-test="people-huy" variant="outline" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button data-test="people-luu-thay-doi" onClick={submit}>Lưu thay đổi</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
