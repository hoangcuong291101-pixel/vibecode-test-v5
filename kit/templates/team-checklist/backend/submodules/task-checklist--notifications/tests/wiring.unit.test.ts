import { describe, expect, it } from 'vitest';
import { registerTaskChecklistNotifications } from '../index';

describe('task-checklist--notifications', () => {
  it('R1: registers notification enricher without throwing', () => {
    expect(() => registerTaskChecklistNotifications()).not.toThrow();
  });
});

