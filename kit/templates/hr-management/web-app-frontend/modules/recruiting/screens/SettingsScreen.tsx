import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  hrApi,
  type Department,
  type EmailTemplate,
  type InviteCode,
  type LabelItem,
  type Stage,
  type WorkspaceSettings,
} from '../../../core/api/hr';
import { listMembers, removeMember } from '../../../core/api/workspaces';
import { changeMemberRole } from '../../../core/api/hr';
import type { Member } from '../../../core/api/types';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import TextField from '../../../core/components/TextField';
import { InitialsAvatar, TintChip } from '../../../core/components/TintChip';
import { navigate } from '../../../core/router';
import { isAdminRole, ROLE_LABELS, type Role } from '../../../core/hr-roles';
import { formatVnDate } from '../hr-format';
import { CreateAccountSheet, DisabledBadge, ManagedAccountActions, type AccountRole } from '../components/ManagedAccounts';
import { cn } from '../../../core/lib/utils';

const ACCOUNT_ROLES: AccountRole[] = [
  { value: 'admin', label: 'Quản trị' },
  { value: 'recruiter', label: 'Tuyển dụng' },
  { value: 'interviewer', label: 'Người phỏng vấn' },
];

type TabKey = 'company' | 'careers' | 'departments' | 'pipeline' | 'email-templates' | 'labels' | 'members' | 'permissions';

export default function SettingsScreen({
  workspaceId,
  role,
  initialTab,
}: {
  workspaceId: number;
  role: Role;
  initialTab?: string;
}) {
  const admin = isAdminRole(role);
  const tabs: { key: TabKey; label: string; adminOnly?: boolean }[] = [
    { key: 'company', label: 'Doanh nghiệp', adminOnly: true },
    { key: 'careers', label: 'Trang tuyển dụng', adminOnly: true },
    { key: 'departments', label: 'Phòng ban', adminOnly: true },
    { key: 'pipeline', label: 'Quy trình tuyển', adminOnly: true },
    { key: 'email-templates', label: 'Mẫu email' },
    { key: 'labels', label: 'Nhãn' },
    { key: 'members', label: 'Thành viên' },
    { key: 'permissions', label: 'Phân quyền' },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || admin);
  const defaultTab = (visibleTabs.find((t) => t.key === initialTab)?.key ?? visibleTabs[0].key) as TabKey;
  const [tab, setTab] = useState<TabKey>(defaultTab);

  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);

  // Form states
  const [accountOpen, setAccountOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'recruiter' | 'interviewer'>('interviewer');

  const load = useCallback(async () => {
    const [st, d, s, e, l, m, ic] = await Promise.all([
      hrApi.getSettings(workspaceId).catch(() => null),
      hrApi.listDepartments(workspaceId),
      hrApi.listStages(workspaceId),
      hrApi.listEmailTemplates(workspaceId).catch(() => ({ items: [] })),
      hrApi.listLabels(workspaceId),
      listMembers(workspaceId),
      admin ? hrApi.listInviteCodes(workspaceId) : Promise.resolve({ items: [] }),
    ]);
    setSettings(st);
    setDepartments(d.items);
    setStages(s.items);
    setEmailTemplates(e.items);
    setLabels(l.items);
    setMembers(m);
    setInviteCodes(ic.items);
  }, [workspaceId, admin]);

  useEffect(() => {
    load();
  }, [load]);

  function selectTab(k: TabKey) {
    setTab(k);
    navigate(`/settings/${k}`);
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 data-test="settings-title" className="text-[28px] font-semibold">Cài đặt</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          {visibleTabs.map((t) => (
            <button data-test="settings-select-tab"
              key={t.key}
              type="button"
              onClick={() => selectTab(t.key)}
              className={cn(
                'block w-full rounded-[var(--radius-ui)] px-3 py-2 text-left text-sm',
                tab === t.key ? 'bg-[var(--tint-blue-bg)] font-medium text-[var(--tint-blue-ink)]' : 'hover:bg-hover',
              )}
            >
              {t.label}
            </button>
          ))}
        </aside>

        <Card className="p-6">
          {(tab === 'company' || tab === 'careers') && settings && (
            <div className="max-w-lg space-y-4">
              <h2 className="text-lg font-semibold">{tab === 'company' ? 'Thông tin doanh nghiệp' : 'Trang tuyển dụng công khai'}</h2>
              {tab === 'company' ? (
                <TextField
                  label="Email liên hệ trên trang tuyển dụng"
                  value={settings.contactEmail ?? ''}
                  onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                />
              ) : (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <input data-test="settings-settings-2"
                      type="checkbox"
                      checked={settings.careersEnabled}
                      onChange={(e) => setSettings({ ...settings, careersEnabled: e.target.checked })}
                    />
                    <span>Bật trang tuyển dụng công khai</span>
                  </label>
                  <TextField
                    label="Mã đường dẫn (slug)"
                    value={settings.careersSlug}
                    onChange={(e) => setSettings({ ...settings, careersSlug: e.target.value })}
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="settings-settings" className="text-sm font-medium">Giới thiệu ngắn</label>
                    <textarea id="settings-settings" data-test="settings-settings"
                      rows={3}
                      value={settings.careersIntro}
                      onChange={(e) => setSettings({ ...settings, careersIntro: e.target.value })}
                      className="w-full rounded-[var(--radius-ui)] border border-border bg-field p-3 text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button data-test="settings-sao-chep-lien-ket-2"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${window.location.origin}/#/careers/${settings.careersSlug}`);
                        toast.success('Đã sao chép.');
                      }}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                      <span>Sao chép liên kết</span>
                    </Button>
                    <Button data-test="settings-mo-trang" variant="outline" onClick={() => window.open(`#/careers/${settings.careersSlug}`, '_blank')}>
                      <ExternalLink className="size-4" aria-hidden="true" />
                      <span>Mở trang</span>
                    </Button>
                  </div>
                </>
              )}
              <Button data-test="settings-luu-thay-doi"
                onClick={async () => {
                  await hrApi.updateSettings(workspaceId, {
                    contactEmail: settings.contactEmail || null,
                    careersSlug: settings.careersSlug,
                    careersEnabled: settings.careersEnabled,
                    careersIntro: settings.careersIntro,
                  });
                  toast.success('Đã lưu cài đặt.');
                }}
              >
                Lưu thay đổi
              </Button>
            </div>
          )}

          {tab === 'departments' && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Phòng ban</h2>
              <div className="flex gap-2">
                <input data-test="settings-ten-phong-ban-moi"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Tên phòng ban mới..."
                  className="h-10 flex-1 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                />
                <Button data-test="settings-them"
                  onClick={async () => {
                    if (!newDeptName.trim()) return;
                    await hrApi.createDepartment(workspaceId, { name: newDeptName.trim(), color: 'blue' });
                    setNewDeptName('');
                    toast.success('Đã thêm phòng ban.');
                    load();
                  }}
                >
                  Thêm
                </Button>
              </div>
              <div className="divide-y divide-border">
                {departments.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2.5">
                    <TintChip color={d.color}>{d.name}</TintChip>
                    <button data-test="settings-async"
                      type="button"
                      onClick={async () => {
                        try {
                          await hrApi.deleteDepartment(workspaceId, d.id);
                          load();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Không xoá được.');
                        }
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'pipeline' && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Quy trình tuyển (5 vòng cố định)</h2>
              <div className="space-y-2">
                {stages.map((st) => (
                  <div key={st.key} className="flex items-center gap-3">
                    <input data-test="settings-input"
                      defaultValue={st.label}
                      onBlur={async (e) => {
                        const v = e.target.value.trim();
                        if (v && v !== st.label) {
                          await hrApi.renameStage(workspaceId, st.key, v);
                          toast.success('Đã đổi tên vòng.');
                        }
                      }}
                      className="h-10 flex-1 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'email-templates' && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Mẫu email</h2>
              <div className="divide-y divide-border">
                {emailTemplates.map((t) => (
                  <div key={t.id} className="py-3">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-sm text-muted-foreground">{t.subject}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'labels' && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Nhãn ứng viên</h2>
              <div className="flex gap-2">
                <input data-test="settings-ten-nhan-moi"
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="Tên nhãn mới..."
                  className="h-10 flex-1 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                />
                <Button data-test="settings-them-nhan"
                  onClick={async () => {
                    if (!newLabelName.trim()) return;
                    await hrApi.createLabel(workspaceId, { name: newLabelName.trim(), color: 'purple' });
                    setNewLabelName('');
                    load();
                  }}
                >
                  Thêm nhãn
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {labels.map((l) => (
                  <TintChip key={l.id} color={l.color}>
                    {l.name}
                  </TintChip>
                ))}
              </div>
            </div>
          )}

          {tab === 'members' && (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">Thành viên ({members.length})</h2>
                  {admin && (
                    <Button data-test="settings-create-account" variant="outline" onClick={() => setAccountOpen(true)}>
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Tạo tài khoản</span>
                    </Button>
                  )}
                </div>
                <div className="mt-3 divide-y divide-border">
                  {members.map((m) => (
                    <div key={m.userId} data-test="settings-member-row" className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="flex items-center gap-3">
                        <InitialsAvatar name={m.displayName} size="sm" />
                        <div>
                          <p className="flex items-center gap-2 font-medium">{m.displayName}<DisabledBadge member={m} /></p>
                          <p className="text-xs text-muted-foreground">@{m.username}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {admin && <ManagedAccountActions workspaceId={workspaceId} member={m} onDone={load} />}
                        {admin && m.role !== 'owner' ? (
                          <>
                            <select aria-label="Vai trò thành viên" data-test="settings-quan-tri-tuyen-dung-2"
                              value={m.role}
                              onChange={async (e) => {
                                await changeMemberRole(workspaceId, m.userId, e.target.value as 'admin' | 'recruiter' | 'interviewer');
                                toast.success(`Đã đổi vai trò của ${m.displayName}.`);
                                load();
                              }}
                              className="h-9 rounded-[var(--radius-ui)] border border-border bg-field px-2 text-sm"
                            >
                              <option value="admin">Quản trị</option>
                              <option value="recruiter">Tuyển dụng</option>
                              <option value="interviewer">Người phỏng vấn</option>
                            </select>
                            <Button data-test="settings-xoa-thanh-vien"
                              variant="ghost"
                              size="icon"
                              aria-label="Xoá thành viên"
                              onClick={async () => {
                                await removeMember(workspaceId, m.userId);
                                load();
                              }}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </>
                        ) : (
                          <TintChip color="blue">{ROLE_LABELS[m.role as Role] ?? m.role}</TintChip>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {admin && (
                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="font-semibold">Mời thành viên bằng mã mời một lần</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label="Vai trò của lời mời" data-test="settings-quan-tri-tuyen-dung"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as 'admin' | 'recruiter' | 'interviewer')}
                      className="h-10 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
                    >
                      <option value="admin">Quản trị</option>
                      <option value="recruiter">Tuyển dụng</option>
                      <option value="interviewer">Người phỏng vấn</option>
                    </select>
                    <Button data-test="settings-tao-ma-moi"
                      onClick={async () => {
                        await hrApi.createInviteCode(workspaceId, inviteRole);
                        toast.success('Đã tạo mã mời.');
                        load();
                      }}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Tạo mã mời</span>
                    </Button>
                  </div>
                  {inviteCodes.map((ic) => (
                    <div key={ic.id} className="flex items-center justify-between rounded-[var(--radius-ui)] border border-border px-3 py-2 text-sm">
                      <div>
                        <span className="font-mono font-semibold">{ic.code}</span> · {ROLE_LABELS[ic.role]} · Hết hạn {formatVnDate(ic.expiresAt)}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button data-test="settings-sao-chep-lien-ket"
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            await navigator.clipboard.writeText(`${window.location.origin}/#/join/${ic.code}`);
                            toast.success('Đã sao chép liên kết.');
                          }}
                        >
                          Sao chép liên kết
                        </Button>
                        <Button data-test="settings-thu-hoi"
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await hrApi.deleteInviteCode(workspaceId, ic.id);
                            load();
                          }}
                        >
                          Thu hồi
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <CreateAccountSheet open={accountOpen} onOpenChange={setAccountOpen} workspaceId={workspaceId} roles={ACCOUNT_ROLES} onDone={load} />

          {tab === 'permissions' && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Phân quyền theo vai trò</h2>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2">Quyền</th>
                    <th className="py-2">Quản trị</th>
                    <th className="py-2">Tuyển dụng</th>
                    <th className="py-2">Người phỏng vấn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr><td className="py-2">Tin tuyển dụng & Pipeline</td><td>Đủ</td><td>Đủ</td><td>Chỉ tin được gán</td></tr>
                  <tr><td className="py-2">Kéo vòng, loại, lên lịch</td><td>Có</td><td>Có</td><td>Không</td></tr>
                  <tr><td className="py-2">Chấm phiếu đánh giá</td><td>Có</td><td>Có</td><td>Buổi được mời</td></tr>
                  <tr><td className="py-2">Hồ sơ nhân sự</td><td>Đủ (cả lương, CCCD)</td><td>Xem cơ bản</td><td>Không</td></tr>
                  <tr><td className="py-2">Cài đặt doanh nghiệp, thành viên</td><td>Có</td><td>Không</td><td>Không</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
