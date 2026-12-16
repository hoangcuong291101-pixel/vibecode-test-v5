import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, Upload } from 'lucide-react';
import { hrApi, uploadWorkspaceFile, type EmailTemplate, type JobListItem } from '../../../core/api/hr';
import { ApiError } from '../../../core/api/client';
import { listMembers } from '../../../core/api/workspaces';
import type { Member } from '../../../core/api/types';
import { Button } from '../../../core/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../core/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../../core/components/ui/sheet';
import TextField from '../../../core/components/TextField';
import { cn } from '../../../core/lib/utils';
import {
  buildMailtoUrl,
  INTERVIEW_FORMAT_LABELS,
  REJECT_REASONS,
  renderEmailVariables,
  SOURCE_LABELS,
  todayVn,
} from '../hr-format';
import { CANDIDATE_SOURCES } from 'backend/contract';

export function ScorePills({
  value,
  onChange,
  readonly = false,
}: {
  value: number;
  onChange?: (val: number) => void;
  readonly?: boolean;
}) {
  const activeClass =
    value >= 4
      ? 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-ink)] border-transparent'
      : value === 3
        ? 'bg-[var(--tint-yellow-bg)] text-[var(--tint-yellow-ink)] border-transparent'
        : 'bg-[var(--tint-red-bg)] text-[var(--tint-red-ink)] border-transparent';

  return (
    <div className="flex items-center gap-2">
      {[1, 2, 3, 4, 5].map((score) => {
        const filled = score <= value;
        if (readonly) {
          return (
            <span
              key={score}
              className={cn(
                'grid size-9 place-items-center rounded-[6px] border text-sm font-medium tabular-nums',
                filled ? activeClass : 'border-border text-muted-foreground',
              )}
            >
              {score}
            </span>
          );
        }
        return (
          <button data-test="hr-sheets-on-change"
            key={score}
            type="button"
            aria-pressed={value === score}
            onClick={() => onChange?.(score)}
            className={cn(
              'grid size-9 place-items-center rounded-[6px] border text-sm font-medium tabular-nums transition-colors',
              filled ? activeClass : 'border-border text-muted-foreground hover:bg-hover',
            )}
          >
            {score}
          </button>
        );
      })}
    </div>
  );
}

export function AddCandidateSheet({
  workspaceId,
  open,
  onOpenChange,
  defaultJobId,
  onSaved,
}: {
  workspaceId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultJobId?: number;
  onSaved: () => void;
}) {
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [headline, setHeadline] = useState('');
  const [jobId, setJobId] = useState<string>(defaultJobId ? String(defaultJobId) : '');
  const [source, setSource] = useState<string>('topcv');
  const [sourceNote, setSourceNote] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    hrApi.listJobs(workspaceId).then((res) => {
      const openOrPaused = res.items.filter((j) => j.status === 'open' || j.status === 'paused');
      setJobs(openOrPaused);
      if (!jobId && openOrPaused[0]) setJobId(String(defaultJobId ?? openOrPaused[0].id));
    });
  }, [open, workspaceId, defaultJobId, jobId]);

  async function submit(existingCandidateId?: number) {
    if (!fullName.trim()) {
      setError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!jobId) {
      setError('Vui lòng chọn tin tuyển dụng.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const created = await hrApi.createCandidate(workspaceId, {
        fullName: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        location: location.trim() || null,
        headline: headline.trim() || null,
        jobId: Number(jobId),
        source,
        sourceNote: sourceNote.trim() || null,
        existingCandidateId,
      });
      if (cvFile) {
        await uploadWorkspaceFile(workspaceId, `/candidates/${created.candidateId}/files`, cvFile);
      }
      toast.success(`Đã thêm ${fullName.trim()}.`);
      setFullName('');
      setEmail('');
      setPhone('');
      setLocation('');
      setHeadline('');
      setSourceNote('');
      setCvFile(null);
      onOpenChange(false);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else if (err instanceof Error) setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[560px]">
        <SheetHeader>
          <SheetTitle>Thêm ứng viên</SheetTitle>
          <SheetDescription>Nhập thông tin ứng viên và tải CV (PDF, DOC, DOCX, tối đa 5 MB).</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          <TextField
            label="Họ và tên *"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            data-test="add-candidate-name"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-test="add-candidate-email"
            />
            <TextField label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Địa điểm" value={location} onChange={(e) => setLocation(e.target.value)} />
            <TextField label="Vị trí hiện tại" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-chon-tin-tuyen-dung" className="text-sm font-medium">Ứng tuyển vào *</label>
            <select id="hr-sheets-chon-tin-tuyen-dung" data-test="hr-sheets-chon-tin-tuyen-dung"
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
            >
              <option value="">Chọn tin tuyển dụng</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="hr-sheets-candidate-sources-map-s" className="text-sm font-medium">Nguồn *</label>
              <select id="hr-sheets-candidate-sources-map-s" data-test="hr-sheets-candidate-sources-map-s"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {CANDIDATE_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s] ?? s}
                  </option>
                ))}
              </select>
            </div>
            <TextField label="Ghi chú nguồn" value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-cv-file" className="text-sm font-medium">CV (PDF, DOC, DOCX)</label>
            <label className="flex cursor-pointer items-center justify-between rounded-[var(--radius-ui)] border border-dashed border-border p-3 text-sm hover:bg-hover">
              <span className="flex items-center gap-2 text-muted-foreground">
                <Upload className="size-4" aria-hidden="true" />
                {cvFile ? cvFile.name : 'Chọn tệp CV (tối đa 5 MB)'}
              </span>
              <input id="hr-sheets-cv-file" data-test="hr-sheets-cv-file"
                type="file"
                accept=".pdf,.doc,.docx"
                className="hidden"
                onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 pt-4">
            <Button data-test="hr-sheets-huy-3" variant="outline" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button data-test="add-candidate-submit" disabled={saving} onClick={() => submit()}>
              {saving ? 'Đang lưu…' : 'Thêm ứng viên'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function RejectDialog({
  open,
  onOpenChange,
  candidateName,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateName: string;
  onConfirm: (reason: string, openEmailAfter: boolean) => Promise<void>;
}) {
  const [choice, setChoice] = useState<string>(REJECT_REASONS[0]);
  const [note, setNote] = useState('');
  const [openEmail, setOpenEmail] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleConfirm() {
    const reason = note.trim() ? `${choice}: ${note.trim()}` : choice;
    setSaving(true);
    try {
      await onConfirm(reason.slice(0, 200), openEmail);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Loại {candidateName}?</DialogTitle>
          <DialogDescription>Ứng viên sẽ rời khỏi bảng kanban và có thể khôi phục lại sau.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-reject-reasons-map-r" className="text-sm font-medium">Lý do *</label>
            <select id="hr-sheets-reject-reasons-map-r" data-test="hr-sheets-reject-reasons-map-r"
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
            >
              {REJECT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <TextField label="Ghi thêm" value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="flex items-center gap-2 text-sm">
            <input data-test="hr-sheets-open-email-2" type="checkbox" checked={openEmail} onChange={(e) => setOpenEmail(e.target.checked)} />
            <span>Soạn email từ chối sau khi loại</span>
          </label>
        </div>
        <DialogFooter>
          <Button data-test="hr-sheets-huy-2" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button data-test="hr-sheets-loai-ung-vien" variant="destructive" disabled={saving} onClick={handleConfirm}>
            Loại ứng viên
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ScheduleInterviewSheet({
  workspaceId,
  applicationId,
  candidateName,
  open,
  onOpenChange,
  onSaved,
}: {
  workspaceId: number;
  applicationId: number;
  candidateName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (openEmail: boolean) => void;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [title, setTitle] = useState('Phỏng vấn vòng 1');
  const [date, setDate] = useState(todayVn());
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [format, setFormat] = useState<'in_person' | 'video' | 'phone'>('in_person');
  const [locationOrLink, setLocationOrLink] = useState('');
  const [interviewerIds, setInterviewerIds] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [openEmail, setOpenEmail] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    listMembers(workspaceId).then((items) => {
      setMembers(items);
      if (interviewerIds.length === 0 && items[0]) setInterviewerIds([items[0].userId]);
    });
  }, [open, workspaceId, interviewerIds.length]);

  function toggleInterviewer(uid: number) {
    setInterviewerIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : prev.length < 3 ? [...prev, uid] : prev,
    );
  }

  async function submit() {
    if (!title.trim() || interviewerIds.length === 0) {
      setError('Vui lòng nhập tên vòng và chọn ít nhất 1 người phỏng vấn.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const res = await hrApi.createInterview(workspaceId, {
        applicationId,
        title: title.trim(),
        date,
        startTime,
        durationMinutes,
        format,
        locationOrLink: locationOrLink.trim() || null,
        interviewerIds,
        notes: notes.trim() || null,
      });
      if (res.conflicts.length > 0) {
        toast.warning(res.conflicts[0]);
      } else {
        toast.success(`Đã lên lịch phỏng vấn ${candidateName}.`);
      }
      onOpenChange(false);
      onSaved(openEmail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được lịch.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[560px]">
        <SheetHeader>
          <SheetTitle>Lên lịch phỏng vấn</SheetTitle>
          <SheetDescription>Ứng viên: {candidateName}</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          <TextField label="Tên vòng *" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label="Ngày *" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <TextField label="Giờ bắt đầu *" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <div className="space-y-1.5">
              <label htmlFor="hr-sheets-30-45-60-90" className="text-sm font-medium">Thời lượng</label>
              <select id="hr-sheets-30-45-60-90" data-test="hr-sheets-30-45-60-90"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {[30, 45, 60, 90].map((d) => (
                  <option key={d} value={d}>
                    {d} phút
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="hr-sheets-object-entries-interview-format" className="text-sm font-medium">Hình thức</label>
              <select id="hr-sheets-object-entries-interview-format" data-test="hr-sheets-object-entries-interview-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as 'in_person' | 'video' | 'phone')}
                className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
              >
                {Object.entries(INTERVIEW_FORMAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              label={format === 'video' ? 'Liên kết họp' : 'Địa điểm'}
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-open-email" className="text-sm font-medium">Người phỏng vấn * (1–3 người)</label>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const selected = interviewerIds.includes(m.userId);
                return (
                  <button data-test="hr-sheets-toggle-interviewer"
                    key={m.userId}
                    type="button"
                    onClick={() => toggleInterviewer(m.userId)}
                    className={cn(
                      'rounded-[var(--radius-ui)] border px-3 py-1.5 text-sm transition-colors',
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
          </div>
          <TextField label="Ghi chú cho người phỏng vấn" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <label className="flex items-center gap-2 text-sm">
            <input id="hr-sheets-open-email" data-test="hr-sheets-open-email" type="checkbox" checked={openEmail} onChange={(e) => setOpenEmail(e.target.checked)} />
            <span>Soạn email mời sau khi lưu</span>
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 pt-4">
            <Button data-test="hr-sheets-huy" variant="outline" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button data-test="hr-sheets-submit" disabled={saving} onClick={submit}>
              {saving ? 'Đang lưu…' : 'Lưu lịch'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function EmailComposeSheet({
  workspaceId,
  candidateId,
  candidateEmail,
  vars,
  open,
  onOpenChange,
  defaultTemplateName,
  onSent,
}: {
  workspaceId: number;
  candidateId: number;
  candidateEmail: string | null;
  vars: Record<string, string | undefined>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTemplateName?: string;
  onSent?: () => void;
}) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [missing, setMissing] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    hrApi.listEmailTemplates(workspaceId).then((res) => {
      setTemplates(res.items);
      const match =
        (defaultTemplateName && res.items.find((t) => t.name === defaultTemplateName)) || res.items[0];
      if (match) applyTemplate(match);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- applyTemplate runs once when sheet opens with current vars
  }, [open, workspaceId, defaultTemplateName]);

  function applyTemplate(t: EmailTemplate) {
    setSelectedId(t.id);
    const s = renderEmailVariables(t.subject, vars);
    const b = renderEmailVariables(t.body, vars);
    setSubject(s.text);
    setBody(b.text);
    setMissing([...new Set([...s.missing, ...b.missing])]);
  }

  async function logEmailAction() {
    const tpl = templates.find((t) => t.id === selectedId);
    await hrApi.createCandidateActivity(workspaceId, candidateId, {
      kind: 'email',
      content: `Đã soạn email: ${tpl?.name ?? subject}`,
    });
    onSent?.();
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(`Tiêu đề: ${subject}\n\n${body}`);
    await logEmailAction();
    toast.success('Đã sao chép.');
  }

  async function handleMailto() {
    if (!candidateEmail) return;
    await logEmailAction();
    window.location.href = buildMailtoUrl(candidateEmail, subject, body);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[560px]">
        <SheetHeader>
          <SheetTitle>Soạn email</SheetTitle>
          <SheetDescription>Chọn mẫu email, chỉnh sửa và sao chép hoặc mở trong ứng dụng email.</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-templates-map-t" className="text-sm font-medium">Mẫu email</label>
            <select id="hr-sheets-templates-map-t" data-test="hr-sheets-templates-map-t"
              value={selectedId}
              onChange={(e) => {
                const t = templates.find((x) => x.id === Number(e.target.value));
                if (t) applyTemplate(t);
              }}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          {missing.length > 0 && (
            <p className="rounded-[var(--radius-ui)] bg-[var(--tint-yellow-bg)] px-3 py-2 text-xs text-[var(--tint-yellow-ink)]">
              Chưa có dữ liệu cho: {missing.join(', ')}
            </p>
          )}
          <TextField label="Tiêu đề" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <div className="space-y-1.5">
            <label htmlFor="hr-sheets-body" className="text-sm font-medium">Nội dung</label>
            <textarea id="hr-sheets-body" data-test="hr-sheets-body"
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
            />
          </div>
          {!candidateEmail && <p className="text-xs text-destructive">Ứng viên chưa có email.</p>}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button data-test="hr-sheets-sao-chep-noi-dung" variant="outline" disabled={!candidateEmail} onClick={handleCopy}>
              <Copy className="size-4" aria-hidden="true" />
              <span>Sao chép nội dung</span>
            </Button>
            <Button data-test="hr-sheets-mo-trong-ung-dung" disabled={!candidateEmail || body.length > 1800} onClick={handleMailto}>
              <ExternalLink className="size-4" aria-hidden="true" />
              <span>Mở trong ứng dụng email</span>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
