import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Search } from 'lucide-react';
import { hrApi, type Department, type JobDetail, type JobListItem } from '../../../core/api/hr';
import { listMembers } from '../../../core/api/workspaces';
import type { Member } from '../../../core/api/types';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import EmptyState from '../../../core/components/EmptyState';
import TextField from '../../../core/components/TextField';
import { TintChip } from '../../../core/components/TintChip';
import { navigate } from '../../../core/router';
import { isRecruiterOrAdmin, type Role } from '../../../core/hr-roles';
import { EMPLOYMENT_TYPE_LABELS, formatSalaryRange, formatVnDate, JOB_STATUS_LABELS } from '../hr-format';
import { cn } from '../../../core/lib/utils';

const STATUS_TABS = [
  { key: 'open', label: 'Đang tuyển' },
  { key: 'draft', label: 'Nháp' },
  { key: 'paused', label: 'Tạm dừng' },
  { key: 'closed', label: 'Đã đóng' },
  { key: 'all', label: 'Tất cả' },
] as const;

export function JobsListScreen({ workspaceId, role }: { workspaceId: number; role: Role }) {
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [departments, setDepartments] = useState<Department[]>([]);
  const [status, setStatus] = useState('open');
  const [departmentId, setDepartmentId] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const [jRes, dRes] = await Promise.all([
      hrApi.listJobs(workspaceId, {
        status,
        departmentId: departmentId ? Number(departmentId) : undefined,
        q: q || undefined,
      }),
      hrApi.listDepartments(workspaceId),
    ]);
    setJobs(jRes.items);
    setCounts(jRes.counts);
    setDepartments(dRes.items);
  }, [workspaceId, status, departmentId, q]);

  useEffect(() => {
    load();
  }, [load]);

  const statusColor = (s: string) =>
    s === 'open' ? 'green' : s === 'paused' ? 'yellow' : s === 'draft' ? 'blue' : 'gray';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 data-test="jobs-title" className="text-[28px] font-semibold">Tin tuyển dụng</h1>
          <p className="mt-1 text-sm text-muted-foreground">{counts.all ?? 0} tin tuyển dụng</p>
        </div>
        {isRecruiterOrAdmin(role) && (
          <Button data-test="jobs-create-button" onClick={() => navigate('/jobs/new')}>
            <Plus className="size-4" aria-hidden="true" />
            <span>Tạo tin tuyển dụng</span>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => (
            <button data-test="jobs-action"
              key={t.key}
              type="button"
              onClick={() => setStatus(t.key)}
              className={cn(
                'rounded-[var(--radius-ui)] px-3 py-1.5 text-sm transition-colors',
                status === t.key ? 'bg-[var(--primary-bg)] font-medium text-on-primary' : 'bg-surface border border-border hover:bg-hover',
              )}
            >
              {t.label} ({counts[t.key] ?? 0})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input data-test="jobs-tim-vi-tri-dia"
              type="search"
              placeholder="Tìm vị trí, địa điểm..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface pr-8 pl-3 text-sm"
            />
            <Search className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          </div>
          <select aria-label="Lọc theo phòng ban" data-test="jobs-tat-ca-phong-ban"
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
        </div>
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          title="Chưa có tin tuyển dụng nào trong mục này."
          action={isRecruiterOrAdmin(role) ? <Button data-test="jobs-tao-tin-tuyen-dung" onClick={() => navigate('/jobs/new')}>Tạo tin tuyển dụng</Button> : undefined}
        />
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {jobs.map((j) => (
            <div
              key={j.id}
              data-test="job-row"
              data-id={j.id}
              onClick={() => navigate(`/jobs/${j.id}`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/jobs/${j.id}`); } }}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-hover"
            >
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium">{j.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {j.location}, {EMPLOYMENT_TYPE_LABELS[j.employmentType] ?? j.employmentType}
                </p>
              </div>
              <div className="text-sm text-muted-foreground tabular-nums">
                <p>Đã nhận {j.hiredCount}/{j.headcount}</p>
                <p>{j.activeCount} ứng viên đang xét</p>
              </div>
              <div className="text-sm text-muted-foreground">
                {j.deadline ? `Hạn ${formatVnDate(j.deadline)}` : 'Không giới hạn'}
              </div>
              <div className="flex items-center gap-2">
                <TintChip color={statusColor(j.status)}>{JOB_STATUS_LABELS[j.status]}</TintChip>
                <TintChip color={j.departmentColor}>{j.departmentName}</TintChip>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export function JobFormScreen({ workspaceId, jobId }: { workspaceId: number; jobId?: number }) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [location, setLocation] = useState('Hà Nội');
  const [employmentType, setEmploymentType] = useState('full_time');
  const [headcount, setHeadcount] = useState('1');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryVisible, setSalaryVisible] = useState(true);
  const [deadline, setDeadline] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('');
  const [benefits, setBenefits] = useState('');
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      hrApi.listDepartments(workspaceId),
      listMembers(workspaceId),
      jobId ? hrApi.getJob(workspaceId, jobId) : Promise.resolve(null),
    ]).then(([dRes, mItems, existing]) => {
      setDepartments(dRes.items);
      const managers = mItems.filter((m) => (m.role as string) !== 'interviewer');
      setMembers(mItems);
      if (existing) {
        setTitle(existing.title);
        setDepartmentId(String(existing.departmentId));
        setLocation(existing.location);
        setEmploymentType(existing.employmentType);
        setHeadcount(String(existing.headcount));
        setSalaryMin(existing.salaryMin ? String(existing.salaryMin) : '');
        setSalaryMax(existing.salaryMax ? String(existing.salaryMax) : '');
        setSalaryVisible(existing.salaryVisible);
        setDeadline(existing.deadline ?? '');
        setOwnerId(String(existing.ownerId));
        setDescription(existing.description);
        setRequirements(existing.requirements);
        setBenefits(existing.benefits);
        setMemberIds(existing.members.map((m) => m.userId));
      } else {
        if (dRes.items[0]) setDepartmentId(String(dRes.items[0].id));
        if (managers[0]) setOwnerId(String(managers[0].userId));
      }
    });
  }, [workspaceId, jobId]);

  async function save(targetStatus?: 'draft' | 'open') {
    if (!title.trim()) {
      setError('Vui lòng nhập tên vị trí.');
      return;
    }
    if (!description.trim()) {
      setError('Vui lòng nhập mô tả công việc.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        departmentId: Number(departmentId),
        location: location.trim(),
        employmentType,
        headcount: Number(headcount) || 1,
        salaryMin: salaryMin ? Number(salaryMin) : null,
        salaryMax: salaryMax ? Number(salaryMax) : null,
        salaryVisible,
        deadline: deadline || null,
        ownerId: Number(ownerId),
        description: description.trim(),
        requirements: requirements.trim(),
        benefits: benefits.trim(),
        memberIds,
        ...(targetStatus ? { status: targetStatus } : {}),
      };
      const saved = jobId
        ? await hrApi.updateJob(workspaceId, jobId, payload)
        : await hrApi.createJob(workspaceId, payload);
      toast.success(targetStatus === 'draft' ? 'Đã lưu nháp.' : 'Đã lưu tin tuyển dụng.');
      navigate(`/jobs/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được tin.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <h1 className="text-[28px] font-semibold">{jobId ? 'Sửa tin tuyển dụng' : 'Tạo tin tuyển dụng'}</h1>
        <Button data-test="jobs-quay-lai" variant="outline" onClick={() => navigate('/jobs')}>
          Quay lại
        </Button>
      </div>

      <Card className="max-w-3xl space-y-4 p-6">
        <TextField label="Vị trí *" value={title} onChange={(e) => setTitle(e.target.value)} data-test="job-form-title" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="jobs-departments-map-d" className="text-sm font-medium">Phòng ban *</label>
            <select id="jobs-departments-map-d" data-test="jobs-departments-map-d"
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
          <TextField label="Địa điểm làm việc *" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="jobs-object-entries-employment-type" className="text-sm font-medium">Hình thức</label>
            <select id="jobs-object-entries-employment-type" data-test="jobs-object-entries-employment-type"
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
            >
              {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <TextField label="Số lượng *" type="number" min={1} max={99} value={headcount} onChange={(e) => setHeadcount(e.target.value)} />
          <TextField label="Hạn nộp hồ sơ" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Lương từ (đồng)" type="number" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} />
          <TextField label="Lương đến (đồng)" type="number" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input data-test="jobs-salary-visible" type="checkbox" checked={salaryVisible} onChange={(e) => setSalaryVisible(e.target.checked)} />
          <span>Hiện mức lương trên trang tuyển dụng</span>
        </label>

        <div className="space-y-1.5">
          <label htmlFor="jobs-members-filter-m-m" className="text-sm font-medium">Người phụ trách *</label>
          <select id="jobs-members-filter-m-m" data-test="jobs-members-filter-m-m"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
          >
            {members
              .filter((m) => (m.role as string) !== 'interviewer')
              .map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="jobs-description" className="text-sm font-medium">Mô tả công việc *</label>
          <textarea id="jobs-description" data-test="jobs-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="jobs-requirements" className="text-sm font-medium">Yêu cầu</label>
          <textarea id="jobs-requirements" data-test="jobs-requirements"
            rows={3}
            value={requirements}
            onChange={(e) => setRequirements(e.target.value)}
            className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="jobs-benefits" className="text-sm font-medium">Quyền lợi</label>
          <textarea id="jobs-benefits" data-test="jobs-benefits"
            rows={3}
            value={benefits}
            onChange={(e) => setBenefits(e.target.value)}
            className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          {!jobId ? (
            <>
              <Button data-test="jobs-luu-nhap" variant="outline" disabled={saving} onClick={() => save('draft')}>
                Lưu nháp
              </Button>
              <Button disabled={saving} onClick={() => save('open')} data-test="job-form-publish">
                Đăng tin
              </Button>
            </>
          ) : (
            <Button data-test="jobs-luu-thay-doi" disabled={saving} onClick={() => save()}>
              Lưu thay đổi
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

export function JobDetailScreen({ workspaceId, jobId, role }: { workspaceId: number; jobId: number; role: Role }) {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [slug, setSlug] = useState('');
  const [tab, setTab] = useState<'info' | 'team'>('info');
  const [members, setMembers] = useState<Member[]>([]);

  const load = useCallback(async () => {
    const [j, st, mItems] = await Promise.all([
      hrApi.getJob(workspaceId, jobId),
      hrApi.getSettings(workspaceId).catch(() => null),
      listMembers(workspaceId),
    ]);
    setJob(j);
    if (st) setSlug(st.careersSlug);
    setMembers(mItems);
  }, [workspaceId, jobId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!job) return <p className="text-sm text-muted-foreground">Đang tải…</p>;

  async function setStatus(status: string, msg: string) {
    await hrApi.changeJobStatus(workspaceId, jobId, status);
    toast.success(msg);
    load();
  }

  async function toggleMember(uid: number) {
    if (!job) return;
    const current = job.members.map((m) => m.userId);
    const next = current.includes(uid) ? current.filter((x) => x !== uid) : [...current, uid];
    await hrApi.updateJobMembers(workspaceId, jobId, next);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[28px] font-semibold">{job.title}</h1>
            <TintChip color={job.status === 'open' ? 'green' : 'gray'}>{JOB_STATUS_LABELS[job.status]}</TintChip>
            <TintChip color={job.departmentColor}>{job.departmentName}</TintChip>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.location}, {EMPLOYMENT_TYPE_LABELS[job.employmentType]}, {formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryVisible)}
          </p>
        </div>

        {isRecruiterOrAdmin(role) && (
          <div className="flex flex-wrap gap-2">
            {job.status === 'draft' && (
              <Button data-test="jobs-dang-tin" onClick={() => setStatus('open', 'Đã đăng tin. Tin đã hiện trên trang tuyển dụng.')}>Đăng tin</Button>
            )}
            {job.status === 'open' && (
              <>
                <Button data-test="jobs-tam-dung" variant="outline" onClick={() => setStatus('paused', 'Đã tạm dừng tin.')}>Tạm dừng</Button>
                <Button data-test="jobs-dong-tin" variant="outline" onClick={() => setStatus('closed', 'Đã đóng tin tuyển dụng.')}>Đóng tin</Button>
              </>
            )}
            {job.status === 'paused' && (
              <Button data-test="jobs-tiep-tuc-tuyen" onClick={() => setStatus('open', 'Đã tiếp tục tuyển.')}>Tiếp tục tuyển</Button>
            )}
            {job.status === 'closed' && (
              <Button data-test="jobs-mo-lai" onClick={() => setStatus('open', 'Đã mở lại tin tuyển dụng.')}>Mở lại</Button>
            )}
            <Button data-test="jobs-sua-tin" variant="outline" onClick={() => navigate(`/jobs/${job.id}/edit`)}>Sửa tin</Button>
            {slug && (
              <Button data-test="jobs-sao-chep-lien-ket"
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${window.location.origin}/#/careers/${slug}/${job.id}`);
                  toast.success('Đã sao chép.');
                }}
              >
                Sao chép liên kết
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Stage summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ['applied', 'Ứng tuyển'],
          ['screening', 'Sàng lọc'],
          ['interview', 'Phỏng vấn'],
          ['offer', 'Đề nghị'],
          ['hired', 'Nhận việc'],
        ].map(([k, label]) => (
          <Card
            key={k}
            onClick={() => navigate(`/pipeline/${job.id}`)}
            className="cursor-pointer p-4 transition-colors hover:bg-hover"
          >
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{job.stageCounts[k] ?? 0}</p>
          </Card>
        ))}
      </div>

      <div className="flex gap-4 border-b border-border">
        <button data-test="jobs-thong-tin"
          type="button"
          onClick={() => setTab('info')}
          className={cn('pb-2 text-sm font-medium', tab === 'info' ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-primary)]' : 'text-muted-foreground')}
        >
          Thông tin
        </button>
        <button data-test="jobs-nhom-tuyen"
          type="button"
          onClick={() => setTab('team')}
          className={cn('pb-2 text-sm font-medium', tab === 'team' ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-primary)]' : 'text-muted-foreground')}
        >
          Nhóm tuyển ({job.members.length})
        </button>
      </div>

      {tab === 'info' ? (
        <Card className="space-y-5 p-6">
          <div>
            <h2 className="font-semibold">Mô tả công việc</h2>
            <p className="mt-1 whitespace-pre-line text-sm">{job.description}</p>
          </div>
          {job.requirements && (
            <div>
              <h2 className="font-semibold">Yêu cầu</h2>
              <p className="mt-1 whitespace-pre-line text-sm">{job.requirements}</p>
            </div>
          )}
          {job.benefits && (
            <div>
              <h2 className="font-semibold">Quyền lợi</h2>
              <p className="mt-1 whitespace-pre-line text-sm">{job.benefits}</p>
            </div>
          )}
          <div>
            <h2 className="font-semibold">Tiêu chí đánh giá phỏng vấn</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {job.criteria.map((c) => (
                <li key={c.id}>{c.label}</li>
              ))}
            </ul>
          </div>
        </Card>
      ) : (
        <Card className="space-y-3 p-6">
          <p className="text-sm text-muted-foreground">Người phỏng vấn được chọn sẽ thấy tin và ứng viên của tin này.</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const selected = job.members.some((x) => x.userId === m.userId);
              return (
                <button data-test="jobs-toggle-member"
                  key={m.userId}
                  type="button"
                  disabled={!isRecruiterOrAdmin(role)}
                  onClick={() => toggleMember(m.userId)}
                  className={cn(
                    'rounded-[var(--radius-ui)] border px-3 py-1.5 text-sm',
                    selected
                      ? 'border-[var(--color-primary)] bg-[var(--tint-blue-bg)] text-[var(--tint-blue-ink)] font-medium'
                      : 'border-border hover:bg-hover',
                  )}
                >
                  {m.displayName}
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
