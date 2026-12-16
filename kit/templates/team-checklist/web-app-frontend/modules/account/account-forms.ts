import { z } from 'zod';
import { changePasswordSchema } from "backend/contract";

const repeatMessage = 'Mật khẩu nhập lại chưa khớp.';
const passwordPair = z.object({ newPassword: changePasswordSchema.shape.newPassword, repeatPassword: z.string() });

export const passwordFormSchema = changePasswordSchema
  .extend({ repeatPassword: z.string({ error: repeatMessage }) })
  .refine(({ newPassword, repeatPassword }) => Boolean(repeatPassword) && repeatPassword === newPassword, {
    path: ['repeatPassword'],
    error: repeatMessage,
    when: (payload) => passwordPair.safeParse(payload.value).success,
  });
