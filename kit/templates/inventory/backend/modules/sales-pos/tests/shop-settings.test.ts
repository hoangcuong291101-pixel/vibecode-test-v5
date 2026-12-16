import { describe, expect, it } from 'vitest';
import { createShopScenario, sendJson } from '../../../core/tests/support/workspace-helpers';

describe('print-receipt', () => {
  it('R2 R5: GET /api/shop-settings returns defaults; owner can PATCH; member gets 403', async () => {
    const { ws, owner, member } = await createShopScenario();
    const initial = await sendJson(member, 'GET', '/api/shop-settings', undefined, ws);
    expect(initial.status).toBe(200);
    expect(initial.body.receiptSize).toBe('k80');
    expect(initial.body.receiptFooter).toBe('Cảm ơn quý khách, hẹn gặp lại.');

    const patchMember = await sendJson(member, 'PATCH', '/api/shop-settings', { address: '99 Trần Phú' }, ws);
    expect(patchMember.status).toBe(403);
    expect(patchMember.body.error).toBe('Bạn không có quyền làm việc này.');

    const patchOwner = await sendJson(
      owner,
      'PATCH',
      '/api/shop-settings',
      {
        address: '12 Lê Lợi',
        phone: '0283 822 1234',
        receiptFooter: 'Cảm ơn quý khách!',
        receiptSize: 'a5',
      },
      ws,
    );
    expect(patchOwner.status).toBe(200);
    expect(patchOwner.body.address).toBe('12 Lê Lợi');
    expect(patchOwner.body.receiptSize).toBe('a5');
  });

  it('R5: invalid size, 4-line footer, or >200 chars are refused with 400', async () => {
    const { ws, owner } = await createShopScenario();
    const badSize = await sendJson(owner, 'PATCH', '/api/shop-settings', { receiptSize: 'a4' }, ws);
    expect(badSize.status).toBe(400);

    const badFooter = await sendJson(
      owner,
      'PATCH',
      '/api/shop-settings',
      { receiptFooter: 'a\nb\nc\nd' },
      ws,
    );
    expect(badFooter.status).toBe(400);
    expect(badFooter.body.error).toBe('Chân phiếu tối đa 200 ký tự và 3 dòng.');

    const badAddress = await sendJson(
      owner,
      'PATCH',
      '/api/shop-settings',
      { address: 'a'.repeat(201) },
      ws,
    );
    expect(badAddress.status).toBe(400);
  });
});
