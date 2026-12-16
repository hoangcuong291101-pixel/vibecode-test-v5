import { UserRound } from 'lucide-react';
import type { InvitationIdentity } from "../../../core/api/types";
import Avatar from "../../../core/components/Avatar";

export default function InviteIdentity({ username, user }: InvitationIdentity) {
  return (
    <div className="flex min-w-0 grow items-center gap-3">
      {user ? <Avatar user={user} size="sm" /> :
        <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-label-gray-bg text-label-gray-ink">
          <UserRound className="size-3.5" />
        </span>}
      <div className="grid min-w-0 wrap-anywhere">
        {user && <span className="font-medium">{user.displayName}</span>}
        <small className="text-muted-foreground">@{username}</small>
      </div>
    </div>
  );
}
