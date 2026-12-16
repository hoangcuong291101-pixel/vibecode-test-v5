import type { LucideIcon } from 'lucide-react';
import { Banknote, Landmark, PiggyBank, Smartphone, Wallet } from 'lucide-react';
import type { WalletColor, WalletKind } from 'backend/contract';

export const WALLET_BG_CLASS: Record<WalletColor, string> = {
  w1: 'bg-wallet-1',
  w2: 'bg-wallet-2',
  w3: 'bg-wallet-3',
  w4: 'bg-wallet-4',
  w5: 'bg-wallet-5',
  w6: 'bg-wallet-6',
  w7: 'bg-wallet-7',
  w8: 'bg-wallet-8',
};

export const WALLET_HEX_VAR: Record<WalletColor, string> = {
  w1: 'var(--wallet-1)',
  w2: 'var(--wallet-2)',
  w3: 'var(--wallet-3)',
  w4: 'var(--wallet-4)',
  w5: 'var(--wallet-5)',
  w6: 'var(--wallet-6)',
  w7: 'var(--wallet-7)',
  w8: 'var(--wallet-8)',
};

export const WALLET_KIND_LABEL: Record<WalletKind, string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  other: 'Khác',
  goal: 'Mục tiêu',
};

export const WALLET_KIND_ICON: Record<WalletKind, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  other: Wallet,
  goal: PiggyBank,
};
