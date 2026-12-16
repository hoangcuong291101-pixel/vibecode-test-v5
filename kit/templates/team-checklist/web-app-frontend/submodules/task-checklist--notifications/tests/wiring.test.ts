import { describe, expect, it } from 'vitest';
import { getNotificationHandlers } from '../../../core/hooks';
import { registerTaskChecklistNotificationsFrontend } from '../index';

describe('task-checklist--notifications (frontend)', () => {
  it('U1: registers notification handler', () => {
    registerTaskChecklistNotificationsFrontend();
    expect(getNotificationHandlers().length).toBeGreaterThan(0);
  });
});
