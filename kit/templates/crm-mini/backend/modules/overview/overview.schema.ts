import { z } from 'zod';

export const OVERVIEW_SCOPES = ['team', 'mine'] as const;
export const OverviewScopeSchema = z.enum(OVERVIEW_SCOPES, { error: 'Phạm vi tổng quan không hợp lệ.' });

export const OverviewStageItemSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  count: z.number().int().min(0),
  totalValue: z.number().int().min(0),
});

export const OverviewFollowUpItemSchema = z.object({
  id: z.number().int().positive(),
  contactId: z.number().int().positive(),
  contactName: z.string(),
  title: z.string(),
  dueDate: z.string(),
  dueTime: z.string(),
  overdue: z.boolean(),
});

export const OverviewResponseSchema = z.object({
  scope: OverviewScopeSchema,
  openCount: z.number().int().min(0),
  openValue: z.number().int().min(0),
  wonCountThisMonth: z.number().int().min(0),
  wonValueThisMonth: z.number().int().min(0),
  newContactsThisMonth: z.number().int().min(0),
  totalContacts: z.number().int().min(0),
  stages: z.array(OverviewStageItemSchema),
  followUps: z.array(OverviewFollowUpItemSchema).max(10),
});

export type OverviewScope = z.infer<typeof OverviewScopeSchema>;
export type OverviewStageItem = z.infer<typeof OverviewStageItemSchema>;
export type OverviewFollowUpItem = z.infer<typeof OverviewFollowUpItemSchema>;
export type OverviewResponse = z.infer<typeof OverviewResponseSchema>;
