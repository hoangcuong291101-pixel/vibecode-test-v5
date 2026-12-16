import { describe, expect, it } from 'vitest';
import { WALLET_COLORS } from 'backend/contract';
import {
  WALLET_BG_CLASS,
  WALLET_HEX_VAR,
  WALLET_KIND_ICON,
  WALLET_KIND_LABEL,
} from '../wallet-style';

describe('wallet-style maps', () => {
  it('maps every WALLET_COLOR to bg class and css var', () => {
    for (const color of WALLET_COLORS) {
      expect(WALLET_BG_CLASS[color]).toMatch(/^bg-wallet-\d+$/);
      expect(WALLET_HEX_VAR[color]).toMatch(/^var\(--wallet-\d+\)$/);
    }
  });

  it('maps every WalletKind including goal to Vietnamese label and icon component', () => {
    const kinds = ['cash', 'bank', 'ewallet', 'other', 'goal'] as const;
    for (const kind of kinds) {
      expect(WALLET_KIND_LABEL[kind]).toBeTruthy();
      expect(WALLET_KIND_ICON[kind]).toBeDefined();
    }
  });
});
