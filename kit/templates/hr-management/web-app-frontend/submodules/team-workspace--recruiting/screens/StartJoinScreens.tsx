import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Building2, CheckCircle2 } from 'lucide-react';
import { createWorkspace } from '../../../core/api/workspaces';
import { hrApi } from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import TextField from '../../../core/components/TextField';
import { navigate } from '../../../core/router';
import { ROLE_LABELS } from '../../../core/hr-roles';

export function StartWorkspaceScreen({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!name.trim()) {
      setError('Vui lòng nhập tên doanh nghiệp.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await createWorkspace({ name: name.trim(), color: 'blue' });
      toast.success('Đã tạo doanh nghiệp.');
      onCreated();
      navigate('/', undefined, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được doanh nghiệp.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-page p-4">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[var(--radius-ui)] bg-[var(--tint-blue-bg)] text-[var(--tint-blue-ink)]">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-semibold">Tạo doanh nghiệp của bạn</h1>
            <p className="text-sm text-muted-foreground">Thiết lập không gian tuyển dụng và quản lý nhân sự.</p>
          </div>
        </div>
        <div className="mt-6 space-y-4">
          <TextField
            label="Tên doanh nghiệp *"
            placeholder="Ví dụ: Công ty TNHH Hoa Sen"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error}
            data-test="start-workspace-name"
          />
          <Button className="w-full" disabled={saving} onClick={submit} data-test="start-workspace-submit">
            {saving ? 'Đang tạo…' : 'Tạo doanh nghiệp'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function JoinWorkspaceScreen({ code, onJoined }: { code: string; onJoined: () => void }) {
  const [info, setInfo] = useState<{ workspaceName: string; role: string } | null>(null);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    hrApi
      .inspectInvite(code)
      .then((res) => setInfo({ workspaceName: res.workspaceName, role: res.role }))
      .catch((err) => setError(err instanceof Error ? err.message : 'Mã mời không hợp lệ.'));
  }, [code]);

  async function handleJoin() {
    setJoining(true);
    try {
      await hrApi.joinInvite(code);
      toast.success('Đã tham gia doanh nghiệp.');
      onJoined();
      navigate('/', undefined, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tham gia.');
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-page p-4">
      <Card className="w-full max-w-md p-6">
        {error ? (
          <div className="space-y-4 text-center">
            <h1 className="text-xl font-semibold">Không tìm thấy lời mời</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button data-test="start-join-ve-trang-chu" onClick={() => navigate('/')}>Về trang chủ</Button>
          </div>
        ) : info ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-8 text-[var(--color-primary)]" aria-hidden="true" />
              <div>
                <h1 className="text-xl font-semibold">Lời mời tham gia</h1>
                <p className="text-sm text-muted-foreground">
                  Bạn được mời vào <strong>{info.workspaceName}</strong> với vai trò{' '}
                  <strong>{ROLE_LABELS[info.role as keyof typeof ROLE_LABELS] ?? info.role}</strong>.
                </p>
              </div>
            </div>
            <Button data-test="start-join-handle-join" className="w-full" disabled={joining} onClick={handleJoin}>
              {joining ? 'Đang tham gia…' : 'Tham gia'}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Đang kiểm tra mã mời…</p>
        )}
      </Card>
    </div>
  );
}
