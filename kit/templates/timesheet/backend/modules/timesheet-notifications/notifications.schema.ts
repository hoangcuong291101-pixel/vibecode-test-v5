import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';

// PATCH /api/notifications/:id body.
export const readNotificationSchema = z.object({ read: z.literal(true, { error: INVALID_DATA }) }, { error: INVALID_DATA });
