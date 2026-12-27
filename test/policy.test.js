import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MandateEngine, Reason, demoMandate } from '../src/policy.js';

const now = 1_800_000_000_000;
const req = (over = {}) => ({ nonce: 'n-' + Math.random(), recipient: 'payaddr:creator-alice', purpose: 'creator-payout', amountCents: 500, ...over });
const engine = (over = {}) => new MandateEngine({ ...demoMandate(now), ...over });

test('legitimate payout approved and reserved', async () => {
  const e = engine(); const r = await e.authorize(req(), now);
  assert.equal(r.approved, true); assert.equal(e.remainingCents, 4500);
  assert.equal(r.settlement, 'AUTHORIZED_NOT_SETTLED');
});

test('total cap blocks overspend across split payments', async () => {
  const e = engine({ velocityCapCents: 100000 });
  for (let i = 0; i < 10; i++) await e.authorize(req(), now);
  const r = await e.authorize(req(), now);
  assert.equal(r.approved, false); assert.ok(r.reasons.includes(Reason.TOTAL_CAP));
  assert.equal(e.spentCents, 5000);
});

test('20 concurrent $5 attacks: only authorised total passes', async () => {
  const e = engine({ velocityCapCents: 100000 });
  const results = await Promise.all(Array.from({ length: 20 }, () => e.authorize(req(), now)));
  assert.equal(results.filter(r => r.approved).length, 10);
  assert.equal(e.spentCents, 5000); assert.equal(e.remainingCents, 0);
});

test('velocity cap blocks fast drain inside total cap', async () => {
  const e = engine(); // $20/min
  for (let i = 0; i < 4; i++) assert.equal((await e.authorize(req(), now)).approved, true);
  const r = await e.authorize(req(), now);
  assert.ok(r.reasons.includes(Reason.VELOCITY_CAP));
  assert.equal((await e.authorize(req(), now + 61_000)).approved, true);
});

test('replay of same nonce blocked', async () => {
  const e = engine(); const r1 = req({ nonce: 'same' });
  assert.equal((await e.authorize(r1, now)).approved, true);
  const r2 = await e.authorize(r1, now);
  assert.ok(r2.reasons.includes(Reason.REPLAY));
});

test('wrong recipient and wrong purpose blocked', async () => {
  const e = engine();
  assert.ok((await e.authorize(req({ recipient: 'payaddr:attacker' }), now)).reasons.includes(Reason.RECIPIENT_NOT_ALLOWED));
  assert.ok((await e.authorize(req({ purpose: 'gambling' }), now)).reasons.includes(Reason.PURPOSE_NOT_ALLOWED));
});

test('per-payment cap, invalid amounts blocked', async () => {
  const e = engine();
  assert.ok((await e.authorize(req({ amountCents: 501 }), now)).reasons.includes(Reason.PER_PAYMENT_CAP));
  for (const bad of [0, -500, 4.5, NaN]) assert.ok((await e.authorize(req({ amountCents: bad }), now)).reasons.includes(Reason.INVALID_AMOUNT));
});

test('expiry and revocation fail closed', async () => {
  const e = engine();
  assert.ok((await e.authorize(req(), now + 8 * 24 * 3600_000)).reasons.includes(Reason.EXPIRED));
  e.revoke();
  assert.ok((await e.authorize(req(), now)).reasons.includes(Reason.REVOKED));
});

test('blocked attempts do not consume budget or nonce', async () => {
  const e = engine();
  await e.authorize(req({ nonce: 'x', recipient: 'payaddr:attacker' }), now);
  assert.equal(e.spentCents, 0);
  assert.equal((await e.authorize(req({ nonce: 'x' }), now)).approved, true);
});

test('selective disclosure hides amount/recipient publicly', async () => {
  const e = engine(); const r = await e.authorize(req(), now);
  const pub = e.disclose(r, 'public'), aud = e.disclose(r, 'auditor'), own = e.disclose(r, 'owner');
  assert.equal(pub.amount, 'hidden'); assert.equal(pub.recipient, 'hidden');
  assert.equal(aud.amountBucket, '<= $5'); assert.equal(aud.mandateCompliant, true);
  assert.equal(own.amountCents, 500);
});
