import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { answerInvitation, listMyInvitations } from "../../../core/api/inbox";
import type { Invitation } from "../../../core/api/types";
import Avatar from "../../../core/components/Avatar";
import ErrorText from "../../../core/components/ErrorText";
import RightSheet from "../../../core/components/RightSheet";
import TeamSwatch from "../../../core/components/TeamSwatch";
import { Button } from "../../../core/components/ui/button";
import { Skeleton } from "../../../core/components/ui/skeleton";
import { emitDataChanged } from "../../../core/lib/refresh";
import { errorMessage } from '../../team-workspace/index';
import { formatRelativeTime } from '../relative-time';

type InvitationSheetProps = {
  // null = closed.
  invitationId: number | null;
  onClose: () => void;
};

type State = { kind: 'loading' } | { kind: 'gone' } | { kind: 'failed'; message: string } | { kind: 'ready'; invitation: Invitation };

// "Lời mời vào nhóm": opens from an `invited` notification. Accept joins the team, decline drops the invitation.
export default function InvitationSheet({ invitationId, onClose }: InvitationSheetProps) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (invitationId === null) return;
    let cancelled = false;
    setState({ kind: 'loading' });
    setError(undefined);
    listMyInvitations().then(
      (items) => {
        if (cancelled) return;
        const found = items.find((item) => item.id === invitationId && item.status === 'pending');
        setState(found ? { kind: 'ready', invitation: found } : { kind: 'gone' });
      },
      (caught) => !cancelled && setState({ kind: 'failed', message: errorMessage(caught) }),
    );
    return () => {
      cancelled = true;
    };
  }, [invitationId]);

  async function answer(invitation: Invitation, action: 'accept' | 'decline') {
    setBusy(action);
    setError(undefined);
    try {
      await answerInvitation(invitation.id, action);
      toast.success(action === 'accept' ? `Đã vào nhóm ${invitation.workspace.name}.` : 'Đã từ chối.');
      emitDataChanged();
      onClose();
    } catch (caught) {
      setError(errorMessage(caught));
      emitDataChanged();
    } finally {
      setBusy(null);
    }
  }

  const invitation = state.kind === 'ready' ? state.invitation : null;

  return (
    <RightSheet
      testId="invitation-sheet"
      open={invitationId !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Lời mời vào nhóm"
      footer={
        invitation ? (
          <>
            <Button data-test="invitation-decline" variant="outline" disabled={busy !== null} busy={busy === 'decline'} busyLabel="Đang từ chối…" onClick={() => answer(invitation, 'decline')}>
              Từ chối
            </Button>
            <Button data-test="invitation-accept" disabled={busy !== null} busy={busy === 'accept'} busyLabel="Đang vào nhóm…" onClick={() => answer(invitation, 'accept')}>
              Chấp nhận
            </Button>
          </>
        ) : undefined
      }
    >
      {state.kind === 'loading' && <Skeleton data-test="invitation-loading" className="h-24 w-full" aria-label="Đang tải" />}
      {state.kind === 'failed' && <ErrorText testId="invitation-error">{state.message}</ErrorText>}
      {state.kind === 'gone' && <p data-test="invitation-gone" className="text-muted-foreground">Lời mời này không còn hiệu lực.</p>}
      {invitation && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <TeamSwatch color={invitation.workspace.color} size="xl" />
            <strong data-test="invitation-team" className="text-lg wrap-anywhere">{invitation.workspace.name}</strong>
          </div>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3">
            <dt className="text-muted-foreground">Người mời</dt>
            <dd data-test="invitation-inviter" className="flex items-center gap-2">
              <Avatar user={invitation.invitedBy} size="sm" />
              {invitation.invitedBy.displayName}
            </dd>
            <dt className="text-muted-foreground">Thời gian</dt>
            <dd data-test="invitation-time">{formatRelativeTime(invitation.createdAt)}</dd>
          </dl>
          {error && <ErrorText testId="invitation-error">{error}</ErrorText>}
        </div>
      )}
    </RightSheet>
  );
}
