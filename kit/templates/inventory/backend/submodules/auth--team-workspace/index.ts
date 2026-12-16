import { registerSignupInviteHooks, type SignupInvitePreview } from '../../core/hooks';
import { claimInvitation, resolveSignupInvite } from '../../modules/team-workspace/index';

type TeamInvite = Awaited<ReturnType<typeof resolveSignupInvite>>;

export function registerAuthTeamWorkspace(): void {
  registerSignupInviteHooks({
    resolve: async (db, token) => (await resolveSignupInvite(db, token)) as unknown as SignupInvitePreview,
    claim: (db, invite, user, now) => claimInvitation(db, invite as unknown as TeamInvite, user, now),
  });
}

