import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';

export const markNotificationReadSchema = z.object({ read: z.literal(true, { error: INVALID_DATA }) }, { error: INVALID_DATA });
export type MarkNotificationReadInput = z.output<typeof markNotificationReadSchema>;
