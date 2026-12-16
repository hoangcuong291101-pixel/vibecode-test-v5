import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { listWorkspaces } from '../api/workspaces';
import type { Workspace } from '../api/types';
import { navigate, useRoute } from '../router';
import { Button } from '../components/ui/button';
import ErrorText from '../components/ErrorText';

const STORAGE_KEY = 'inventory_workspace_id';

type WorkspaceContextValue = {
  workspaces: Workspace[];
  current: Workspace | null;
  selectWorkspace: (id: number) => void;
  reload: () => Promise<Workspace[]>;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceGate');
  return ctx;
}

export function WorkspaceGate({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  });
  const { path } = useRoute();

  const reload = useCallback(async () => {
    setError(null);
    try {
      const items = await listWorkspaces();
      setWorkspaces(items);
      return items;
    } catch {
      setError('Không tải được danh sách cửa hàng. Hãy thử lại.');
      return [];
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const current = useMemo(() => {
    if (!workspaces || workspaces.length === 0) return null;
    return workspaces.find((w) => w.id === selectedId) ?? workspaces[0];
  }, [workspaces, selectedId]);

  useEffect(() => {
    if (current) {
      localStorage.setItem(STORAGE_KEY, String(current.id));
    } else if (workspaces && workspaces.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [current, workspaces]);

  useEffect(() => {
    if (workspaces && workspaces.length === 0 && path !== '/start' && !path.startsWith('/join/')) {
      navigate('/start', undefined, true);
    }
  }, [workspaces, path]);

  const selectWorkspace = useCallback((id: number) => {
    setSelectedId(id);
    localStorage.setItem(STORAGE_KEY, String(id));
    navigate('/');
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorText testId="workspace-error">{error}</ErrorText>
        <Button data-test="WorkspaceGate-action-1" className="mt-3" variant="outline" onClick={() => void reload()}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (workspaces === null) {
    return (
      <p data-test="workspace-loading" role="status" className="p-8 text-center text-muted-foreground">
        Đang tải…
      </p>
    );
  }

  return (
    <WorkspaceContext.Provider value={{ workspaces, current, selectWorkspace, reload }}>
      {children}
    </WorkspaceContext.Provider>
  );
}
