import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, Mail, Trash2, Upload, UserCheck } from 'lucide-react';
import {
  hrApi,
  uploadWorkspaceFile,
  type ActivityItem,
  type FileInfo,
  type Stage,
  type TaskItem,
} from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../../core/components/ui/sheet';
import TextField from '../../../core/components/TextField';
import { InitialsAvatar, TintChip } from '../../../core/components/TintChip';
import {
  EmailComposeSheet,
  RejectDialog,
  ScheduleInterviewSheet,
  ScorePills,
} from '../components/HrSheets';
import { useAuth } from '../../auth/index';
import { navigate } from '../../../core/router';
import { isRecruiterOrAdmin, type Role } from '../../../core/hr-roles';
import {
  CONTRACT_TYPE_LABELS,
  formatVnDate,
  formatVnTime,
  INTERVIEW_FORMAT_LABELS,
  RECOMMENDATION_LABELS,
  SOURCE_LABELS,
  todayVn,
} from '../hr-format';
import { cn } from '../../../core/lib/utils';

type ApplicationSummary = {
  id: number;
  jobId: number;
  jobTitle: string;
  departmentName: string;
  departmentColor: 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple';
  stageKey: string;
  stageLabel: string;
  status: string;
  rejectedAt: string | null;
  rejectReason: string | null;
  employeeId: number | null;
  appliedAt: string;
};

type CandidateDetail = {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  headline: string | null;
  source: string;
  sourceNote: string | null;
  primaryFileId: number | null;
  labels: { id: number; name: string; color: string }[];
  applications: ApplicationSummary[];
  files: FileInfo[];
};

export default function CandidateScreen({
  workspaceId,
  workspaceName,
  role,
  candidateId,
  initialAppId,
  initialTab = 'activities',
}: {
  workspaceId: number;
  workspaceName: string;
  role: Role;
  candidateId: number;
  initialAppId?: number;
  initialTab?: string;
}) {
  const { user } = useAuth();
  const [cand, setCand] = useState<CandidateDetail | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [scorecardData, setScorecardData] = useState<Record<string, unknown>[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number>(initialAppId ?? 0);
  const [tab, setTab] = useState<'activities' | 'scorecards' | 'tasks'>(
    initialTab === 'scorecards' ? 'scorecards' : initialTab === 'tasks' ? 'tasks' : 'activities',
  );
  const [noteText, setNoteText] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  // Scorecard state
  const [ratingsMap, setRatingsMap] = useState<Record<number, number>>({});
  const [overallComment, setOverallComment] = useState('');
  const [recommendation, setRecommendation] = useState<'pass' | 'hold' | 'fail'>('pass');

  // Convert state
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [convDeptId, setConvDeptId] = useState('');
  const [convTitle, setConvTitle] = useState('');
  const [convStartDate, setConvStartDate] = useState(todayVn());
  const [convContract, setConvContract] = useState('probation');
  const [convCopyCv, setConvCopyCv] = useState(true);

  const load = useCallback(async () => {
    const [cRes, sRes, aRes, scRes, tRes, dRes] = await Promise.all([
      hrApi.getCandidate(workspaceId, candidateId),
      hrApi.listStages(workspaceId),
      hrApi.listCandidateActivities(workspaceId, candidateId),
      hrApi.getCandidateScorecards(workspaceId, candidateId),
      hrApi.listCandidateTasks(workspaceId, candidateId),
      hrApi.listDepartments(workspaceId),
    ]);
    const detail = cRes as unknown as CandidateDetail;
    setCand(detail);
    setStages(sRes.items);
    setActivities(aRes.items);
    setScorecardData(scRes.items);
    setTasks(tRes.items);
    setDepartments(dRes.items);
    if (!selectedAppId && detail.applications[0]) {
      setSelectedAppId(detail.applications[0].id);
    }
    if (!convDeptId && dRes.items[0]) setConvDeptId(String(dRes.items[0].id));
  }, [workspaceId, candidateId, selectedAppId, convDeptId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!cand) return <p className="text-sm text-muted-foreground">Đang tải hồ sơ ứng viên…</p>;

  const currentApp = cand.applications.find((a) => a.id === selectedAppId) ?? cand.applications[0];
  const primaryFile = cand.files.find((f) => f.id === cand.primaryFileId) ?? cand.files[0];
  const isPdf = primaryFile?.contentType === 'application/pdf';

  async function addNote() {
    if (!noteText.trim()) return;
    await hrApi.createCandidateActivity(workspaceId, candidateId, {
      kind: 'note',
      content: noteText.trim(),
      applicationId: currentApp?.id ?? null,
    });
    setNoteText('');
    load();
  }

  async function handleUploadCv(file: File | undefined) {
    if (!file) return;
    try {
      await uploadWorkspaceFile(workspaceId, `/candidates/${candidateId}/files`, file);
      toast.success('Đã tải CV mới.');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không tải được tệp.');
    }
  }

  async function handleSubmitScorecard(iv: Record<string, unknown>) {
    const criteria = (iv.criteria as { id: number; label: string }[]) ?? [];
    const ratings = criteria.map((c) => ({
      criterionId: c.id,
      score: ratingsMap[c.id] ?? 0,
    }));
    if (ratings.some((r) => r.score < 1 || r.score > 5)) {
      toast.error(`Vui lòng chấm đủ ${criteria.length} tiêu chí.`);
      return;
    }
    await hrApi.submitScorecard(workspaceId, Number(iv.id), {
      recommendation,
      overallComment: overallComment.trim() || null,
      ratings,
    });
    toast.success('Đã nộp phiếu đánh giá.');
    load();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <InitialsAvatar name={cand.fullName} size="lg" />
            <div>
              <h1 data-test="candidate-title" className="text-2xl font-semibold">{cand.fullName}</h1>
              {cand.headline && <p className="text-sm text-muted-foreground">{cand.headline}</p>}
              <p className="mt-1 text-sm text-muted-foreground">
                {[cand.email, cand.phone, cand.location, SOURCE_LABELS[cand.source] ?? cand.source].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>

          {isRecruiterOrAdmin(role) && currentApp && (
            <div className="flex flex-wrap items-center gap-2">
              {currentApp.status === 'active' && (
                <select aria-label="Chuyển giai đoạn" data-test="candidate-stages-map-s"
                  value={currentApp.stageKey}
                  onChange={async (e) => {
                    await hrApi.moveApplication(workspaceId, currentApp.id, e.target.value, 0);
                    toast.success('Đã chuyển vòng.');
                    load();
                  }}
                  className="h-9 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                >
                  {stages.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
              <Button data-test="candidate-len-lich-phong-van" variant="outline" onClick={() => setScheduleOpen(true)}>
                Lên lịch phỏng vấn
              </Button>
              <Button data-test="candidate-soan-email" variant="outline" onClick={() => setEmailOpen(true)}>
                <Mail className="size-4" aria-hidden="true" />
                <span>Soạn email</span>
              </Button>
              {currentApp.status === 'active' && (
                <Button data-test="candidate-loai" variant="destructive" onClick={() => setRejectOpen(true)}>
                  Loại
                </Button>
              )}
              {currentApp.stageKey === 'hired' && !currentApp.employeeId && (
                <Button data-test="candidate-chuyen-thanh-nhan-su"
                  onClick={() => {
                    setConvTitle(currentApp.jobTitle);
                    setConvertOpen(true);
                  }}
                >
                  <UserCheck className="size-4" aria-hidden="true" />
                  <span>Chuyển thành nhân sự</span>
                </Button>
              )}
              {currentApp.employeeId && (
                <Button data-test="candidate-mo-ho-so-nhan" variant="outline" onClick={() => navigate(`/people/${currentApp.employeeId}`)}>
                  Mở hồ sơ nhân sự
                </Button>
              )}
            </div>
          )}
        </div>

        {currentApp?.status === 'rejected' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-ui)] bg-[var(--tint-red-bg)] px-4 py-2.5 text-sm text-[var(--tint-red-ink)]">
            <span>
              Đã loại ở vòng {currentApp.stageLabel} ngày {formatVnDate(currentApp.rejectedAt)}. Lý do: {currentApp.rejectReason}
            </span>
            {isRecruiterOrAdmin(role) && (
              <Button data-test="candidate-khoi-phuc"
                size="sm"
                variant="outline"
                onClick={async () => {
                  await hrApi.restoreApplication(workspaceId, currentApp.id);
                  toast.success('Đã khôi phục.');
                  load();
                }}
              >
                Khôi phục
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* 2 Columns: CV Left, Tabs Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Left: CV */}
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">CV & Tệp đính kèm</h2>
            {isRecruiterOrAdmin(role) && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-ui)] border border-border px-3 py-1.5 text-sm hover:bg-hover">
                <Upload className="size-4" aria-hidden="true" />
                <span>Tải CV mới</span>
                <input data-test="candidate-input" type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => handleUploadCv(e.target.files?.[0])} />
              </label>
            )}
          </div>

          {!primaryFile ? (
            <p className="rounded-[var(--radius-ui)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Chưa có tệp. Tải CV lên để xem tại đây.
            </p>
          ) : isPdf ? (
            <iframe src={primaryFile.url} title={primaryFile.originalName} className="h-[600px] w-full rounded-[var(--radius-ui)] border border-border" />
          ) : (
            <div className="flex items-center justify-between rounded-[var(--radius-ui)] border border-border p-4">
              <span className="text-sm text-muted-foreground">Không xem trước được tệp Word.</span>
              <Button data-test="candidate-tai-ve" variant="outline" size="sm" onClick={() => window.open(`${primaryFile.url}?download=1`, '_blank')}>
                <Download className="size-4" aria-hidden="true" />
                <span>Tải về</span>
              </Button>
            </div>
          )}

          {cand.files.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">Danh sách tệp ({cand.files.length})</p>
              {cand.files.map((f) => (
                <div key={f.id} className="flex items-center justify-between text-sm">
                  <a data-test="candidate-a" href={`${f.url}?download=1`} className="truncate text-[var(--color-primary)] hover:underline">
                    {f.originalName}
                  </a>
                  {isRecruiterOrAdmin(role) && (
                    <button data-test="candidate-xoa"
                      type="button"
                      aria-label={`Xoá ${f.originalName}`}
                      onClick={async () => {
                        await hrApi.deleteFile(workspaceId, f.id);
                        toast.success('Đã xoá tệp.');
                        load();
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Right: Tabs */}
        <Card className="space-y-4 p-5">
          <div className="flex gap-5 border-b border-border">
            {[
              ['activities', 'Hoạt động'],
              ['scorecards', 'Phỏng vấn & Đánh giá'],
              ['tasks', `Việc (${tasks.length})`],
            ].map(([k, label]) => (
              <button data-test="candidate-tab"
                key={k}
                type="button"
                onClick={() => setTab(k as 'activities' | 'scorecards' | 'tasks')}
                className={cn(
                  'pb-2.5 text-sm font-medium',
                  tab === k ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-primary)]' : 'text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'activities' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input data-test="candidate-ghi-chu-nhanh-ve"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Ghi chú nhanh về ứng viên..."
                  className="h-10 flex-1 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                />
                <Button data-test="candidate-luu-ghi-chu" onClick={addNote}>Lưu ghi chú</Button>
              </div>
              <div className="divide-y divide-border">
                {activities.map((a) => (
                  <div key={a.id} className="py-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{a.actorName ?? 'Hệ thống'}</span>
                      <span>
                        {formatVnDate(a.createdAt)} {formatVnTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{a.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'scorecards' && (
            <div className="space-y-4">
              {scorecardData.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Chưa có buổi phỏng vấn nào.</p>
              ) : (
                scorecardData.map((iv) => {
                  const criteria = (iv.criteria as { id: number; label: string }[]) ?? [];
                  const scList = (iv.scorecards as Record<string, unknown>[]) ?? [];
                  const isInvited = Boolean(iv.isInvited);
                  const hiddenCount = Number(iv.hiddenCount ?? 0);
                  return (
                    <div key={String(iv.id)} className="space-y-3 rounded-[var(--radius-ui)] border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold">{String(iv.title)}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatVnDate(String(iv.scheduledAt))} {formatVnTime(String(iv.scheduledAt))} ·{' '}
                            {INTERVIEW_FORMAT_LABELS[String(iv.format)]}
                          </p>
                        </div>
                        <TintChip color={iv.status === 'cancelled' ? 'gray' : 'blue'}>
                          {iv.status === 'cancelled' ? 'Đã huỷ' : `${scList.length} phiếu`}
                        </TintChip>
                      </div>

                      {hiddenCount > 0 && (
                        <p className="rounded-[var(--radius-ui)] bg-[var(--tint-yellow-bg)] px-3 py-2 text-xs text-[var(--tint-yellow-ink)]">
                          Phiếu của {hiddenCount} người khác sẽ hiện sau khi bạn nộp phiếu.
                        </p>
                      )}

                      {scList.map((sc) => (
                        <div key={String(sc.id)} className="rounded-[var(--radius-ui)] bg-page p-3 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{String(sc.interviewerName)}</span>
                            <div className="flex items-center gap-2">
                              <TintChip color={sc.recommendation === 'pass' ? 'green' : sc.recommendation === 'hold' ? 'yellow' : 'red'}>
                                {RECOMMENDATION_LABELS[String(sc.recommendation)]}
                              </TintChip>
                              <span className="font-semibold tabular-nums">{String(sc.avgScore)}/5</span>
                            </div>
                          </div>
                          {Boolean(sc.overallComment) && <p className="mt-1 text-muted-foreground">{String(sc.overallComment)}</p>}
                        </div>
                      ))}

                      {isInvited && iv.status === 'scheduled' && (
                        <div className="space-y-3 border-t border-border pt-3">
                          <p className="text-sm font-semibold">Phiếu đánh giá của bạn</p>
                          {criteria.map((c) => (
                            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm">{c.label}</span>
                              <ScorePills
                                value={ratingsMap[c.id] ?? 0}
                                onChange={(val) => setRatingsMap((p) => ({ ...p, [c.id]: val }))}
                              />
                            </div>
                          ))}
                          <div className="flex gap-2">
                            {(['pass', 'hold', 'fail'] as const).map((rec) => (
                              <button data-test="candidate-recommendation"
                                key={rec}
                                type="button"
                                onClick={() => setRecommendation(rec)}
                                className={cn(
                                  'rounded-[var(--radius-ui)] border px-3 py-1.5 text-sm',
                                  recommendation === rec ? 'border-[var(--color-primary)] bg-[var(--tint-blue-bg)] font-medium' : 'border-border',
                                )}
                              >
                                {RECOMMENDATION_LABELS[rec]}
                              </button>
                            ))}
                          </div>
                          <TextField
                            label="Nhận xét chung"
                            value={overallComment}
                            onChange={(e) => setOverallComment(e.target.value)}
                          />
                          <Button data-test="candidate-nop-phieu" onClick={() => handleSubmitScorecard(iv)}>Nộp phiếu</Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Chưa có nhắc việc nào cho ứng viên này.</p>
              ) : (
                tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-[var(--radius-ui)] border border-border px-3 py-2.5 text-sm">
                    <span>{t.title}</span>
                    <span className="text-xs text-muted-foreground">{t.done ? 'Đã xong' : formatVnDate(t.dueDate)}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      </div>

      {currentApp && (
        <>
          <ScheduleInterviewSheet
            workspaceId={workspaceId}
            applicationId={currentApp.id}
            candidateName={cand.fullName}
            open={scheduleOpen}
            onOpenChange={setScheduleOpen}
            onSaved={() => load()}
          />
          <EmailComposeSheet
            workspaceId={workspaceId}
            candidateId={cand.id}
            candidateEmail={cand.email}
            vars={{
              ten_ung_vien: cand.fullName,
              vi_tri: currentApp.jobTitle,
              ten_cong_ty: workspaceName,
              nguoi_gui: user?.displayName,
            }}
            open={emailOpen}
            onOpenChange={setEmailOpen}
            onSent={() => load()}
          />
          <RejectDialog
            open={rejectOpen}
            onOpenChange={setRejectOpen}
            candidateName={cand.fullName}
            onConfirm={async (reason) => {
              await hrApi.rejectApplication(workspaceId, currentApp.id, reason);
              toast.success(`Đã loại ${cand.fullName}.`);
              load();
            }}
          />
          <Sheet open={convertOpen} onOpenChange={setConvertOpen}>
            <SheetContent className="w-full overflow-y-auto sm:max-w-[520px]">
              <SheetHeader>
                <SheetTitle>Chuyển thành nhân sự</SheetTitle>
                <SheetDescription>Tạo hồ sơ nhân sự từ ứng viên {cand.fullName}.</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="candidate-departments-map-d" className="text-sm font-medium">Phòng ban *</label>
                  <select id="candidate-departments-map-d" data-test="candidate-departments-map-d"
                    value={convDeptId}
                    onChange={(e) => setConvDeptId(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <TextField label="Chức danh *" value={convTitle} onChange={(e) => setConvTitle(e.target.value)} />
                <TextField label="Ngày vào làm *" type="date" value={convStartDate} onChange={(e) => setConvStartDate(e.target.value)} />
                <div className="space-y-1.5">
                  <label htmlFor="candidate-object-entries-contract-type" className="text-sm font-medium">Loại hợp đồng</label>
                  <select id="candidate-object-entries-contract-type" data-test="candidate-object-entries-contract-type"
                    value={convContract}
                    onChange={(e) => setConvContract(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                  >
                    {Object.entries(CONTRACT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input data-test="candidate-conv-copy-cv" type="checkbox" checked={convCopyCv} onChange={(e) => setConvCopyCv(e.target.checked)} />
                  <span>Chép CV sang tài liệu nhân sự</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Button data-test="candidate-huy" variant="outline" onClick={() => setConvertOpen(false)}>
                    Huỷ
                  </Button>
                  <Button data-test="candidate-tao-ho-so-nhan"
                    onClick={async () => {
                      const res = await hrApi.convertToEmployee(workspaceId, currentApp.id, {
                        departmentId: Number(convDeptId),
                        title: convTitle.trim() || currentApp.jobTitle,
                        startDate: convStartDate,
                        contractType: convContract,
                        status: 'probation',
                        copyCv: convCopyCv,
                      });
                      toast.success(`Đã tạo hồ sơ nhân sự ${cand.fullName}.`);
                      setConvertOpen(false);
                      navigate(`/people/${res.employeeId}`);
                    }}
                  >
                    Tạo hồ sơ nhân sự
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </>
      )}
    </div>
  );
}
