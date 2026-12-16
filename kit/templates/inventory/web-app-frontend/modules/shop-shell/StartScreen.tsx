import { useState } from 'react';
import { Store, Ticket } from 'lucide-react';
import { createWorkspace } from '../../core/api/workspaces';
import { joinInvite } from './invite-codes-api';
import { ApiError } from '../../core/api/client';
import { shopNameSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { navigate } from '../../core/router';
import { toast } from 'sonner';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import ErrorText from '../../core/components/ErrorText';

export default function StartScreen() {
  const { reload, selectWorkspace } = useWorkspace();
  const [name, setName] = useState('');
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [createBusy, setCreateBusy] = useState(false);

  const [code, setCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = fieldErrors(shopNameSchema, { name });
    if (!res.success) {
      setCreateErrors(res.errors as Record<string, string>);
      return;
    }
    setCreateBusy(true);
    try {
      const ws = await createWorkspace({ name, color: 'orange' });
      await reload();
      selectWorkspace(ws.id);
      toast.success(`Đã tạo cửa hàng ${ws.name}.`);
      navigate('/');
    } catch (err) {
      setCreateErrors({ name: err instanceof ApiError ? err.message : 'Không tạo được cửa hàng.' });
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      setJoinError('Mã mời không đúng hoặc đã hết hạn.');
      return;
    }
    setJoinBusy(true);
    setJoinError(null);
    try {
      const res = await joinInvite(code.trim());
      await reload();
      selectWorkspace(res.workspace.id);
      toast.success(`Đã tham gia ${res.workspace.name}.`);
      navigate('/');
    } catch (err) {
      setJoinError(err instanceof ApiError ? err.message : 'Mã mời không đúng hoặc đã hết hạn.');
    } finally {
      setJoinBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl items-center px-4 py-12">
      <div className="w-full space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Bắt đầu với cửa hàng của bạn</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tạo cửa hàng mới để bắt đầu bán hàng hoặc nhập mã mời để tham gia cùng cửa hàng có sẵn.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-[var(--radius-ui)] bg-[var(--tint-orange-bg)] text-[var(--tint-orange-fg)]">
                <Store className="size-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold">Tạo cửa hàng mới</h2>
            </div>
            <form noValidate onSubmit={handleCreate} className="space-y-4">
              <TextField
                id="start-create-name"
                label="Tên cửa hàng"
                required
                placeholder="Ví dụ: Tạp hoá Minh An"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setCreateErrors({});
                }}
                error={createErrors.name}
                testId="start-create-name"
              />
              <Button data-test="start-create-submit" type="submit" className="w-full" disabled={createBusy}>
                {createBusy ? 'Đang tạo…' : 'Tạo cửa hàng'}
              </Button>
            </form>
          </div>

          <div className="rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-[var(--radius-ui)] bg-[var(--tint-blue-bg)] text-[var(--tint-blue-fg)]">
                <Ticket className="size-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold">Tham gia bằng mã mời</h2>
            </div>
            <form noValidate onSubmit={handleJoin} className="space-y-4">
              <TextField
                id="start-join-code"
                label="Mã mời"
                placeholder="ABCD-2345"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setJoinError(null);
                }}
                testId="start-join-code"
              />
              {joinError && <ErrorText testId="start-join-error">{joinError}</ErrorText>}
              <Button data-test="start-join-submit" type="submit" variant="outline" className="w-full" disabled={joinBusy}>
                {joinBusy ? 'Đang kiểm tra…' : 'Tham gia'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
