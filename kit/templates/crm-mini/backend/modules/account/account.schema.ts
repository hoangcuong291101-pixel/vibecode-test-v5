// Input rules of the account page (features/account-settings.md); name and password rules come from schemas/auth.ts.
import { z } from 'zod';
import { displayName, newPassword, usernameInput, usernameShape } from '../../core/pure/auth-fields';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { UPDATE_EMPTY } from '../../core/pure/common';

// The initial parse validates JSON fields before the service loads the current username.
const profileFields = z.object({ displayName: displayName.optional(), username: usernameInput.optional() }, { error: INVALID_DATA });
function hasProfileField(value: z.output<typeof profileFields>): boolean {
  return value.displayName !== undefined || value.username !== undefined;
}
export const profileSchema = profileFields.refine(hasProfileField, UPDATE_EMPTY);

export function profileSchemaFor(currentUsername: string) {
  // The unchanged value may predate the current shape rules.
  const username = usernameInput.superRefine((value, context) => {
    if (value === currentUsername || !value) return;
    const checked = usernameShape.safeParse(value);
    if (!checked.success) {
      for (const issue of checked.error.issues) context.addIssue({ code: 'custom', message: issue.message });
    }
  });
  return profileFields.extend({ username: username.optional() }).refine(hasProfileField, UPDATE_EMPTY);
}

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Vui lòng nhập mật khẩu hiện tại.' }).min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
  newPassword: newPassword('Vui lòng nhập mật khẩu mới.'),
}, { error: INVALID_DATA });

export type ProfileInput = z.output<typeof profileSchema>;
export type ChangePasswordInput = z.output<typeof changePasswordSchema>;
