import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const inWorkspace = (workspaceId: number) => ({ 'X-Workspace-Id': String(workspaceId) });

export type TaskRecord = {
  id: number;
  title: string;
  assigneeId: number | null;
  labels: { id: number; name: string; color: string }[];
  subtasks: { id: number; title: string; done: boolean }[];
};

export async function newTask(
  page: Page,
  workspaceId: number,
  data: Record<string, unknown>,
): Promise<TaskRecord> {
  const response = await page.request.post('/api/tasks', {
    headers: inWorkspace(workspaceId),
    data,
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as TaskRecord;
}

export async function newLabel(
  page: Page,
  workspaceId: number,
  name: string,
  color = 'blue',
): Promise<{ id: number; name: string; color: string }> {
  const response = await page.request.post('/api/labels', {
    headers: inWorkspace(workspaceId),
    data: { name, color },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: number; name: string; color: string };
}

export async function getTask(page: Page, workspaceId: number, taskId: number): Promise<TaskRecord> {
  const response = await page.request.get(`/api/tasks/${taskId}`, {
    headers: inWorkspace(workspaceId),
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as TaskRecord;
}
