import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { runRecurring } from './recurring-api';
import type { RecurringRule, Transaction } from '../../core/api/cashbook-types';
import { navigate } from '../../core/router';
import TransactionSheet from './TransactionSheet';

export type QuickAddPreset = {
  type?: 'income' | 'expense' | 'transfer';
  walletId?: number;
  categoryId?: number;
};

type SheetState =
  | { open: false }
  | { open: true; mode: 'create-tx'; preset?: QuickAddPreset }
  | { open: true; mode: 'edit-tx'; tx: Transaction }
  | { open: true; mode: 'create-recurring' }
  | { open: true; mode: 'edit-recurring'; rule: RecurringRule };

type QuickAddContextValue = {
  openNew: (preset?: QuickAddPreset) => void;
  openEdit: (tx: Transaction) => void;
  openNewRecurring: () => void;
  openEditRecurring: (rule: RecurringRule) => void;
  dataVersion: number;
  bumpVersion: () => void;
};

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<SheetState>({ open: false });
  const [dataVersion, setDataVersion] = useState(0);
  const ranRecurring = useRef(false);

  const bumpVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    if (ranRecurring.current) return;
    ranRecurring.current = true;
    runRecurring().then(
      (res) => {
        if (res.created > 0) {
          bumpVersion();
          toast.success(`Đã tự ghi ${res.created} giao dịch định kỳ.`, {
            action: {
              label: 'Xem',
              onClick: () => navigate('/transactions'),
            },
          });
        }
      },
      () => {},
    );
  }, [bumpVersion]);

  const openNew = useCallback((preset?: QuickAddPreset) => {
    setSheet({ open: true, mode: 'create-tx', preset });
  }, []);

  const openEdit = useCallback((tx: Transaction) => {
    setSheet({ open: true, mode: 'edit-tx', tx });
  }, []);

  const openNewRecurring = useCallback(() => {
    setSheet({ open: true, mode: 'create-recurring' });
  }, []);

  const openEditRecurring = useCallback((rule: RecurringRule) => {
    setSheet({ open: true, mode: 'edit-recurring', rule });
  }, []);

  return (
    <QuickAddContext.Provider
      value={{ openNew, openEdit, openNewRecurring, openEditRecurring, dataVersion, bumpVersion }}
    >
      {children}
      {sheet.open && (
        <TransactionSheet
          state={sheet}
          onClose={() => setSheet({ open: false })}
          onSaved={() => {
            bumpVersion();
          }}
        />
      )}
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used inside QuickAddProvider');
  return ctx;
}
