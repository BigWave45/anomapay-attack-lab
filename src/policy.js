// AnomaPay Attack Lab policy engine.
// Money is integer cents. Authorization reserves budget atomically through a
// serialized queue, so concurrent agent requests cannot overspend the mandate.

export const Reason = Object.freeze({
  APPROVED: 'APPROVED',
  INVALID_AMOUNT: 'INVALID_AMOUNT',
  REVOKED: 'REVOKED',
  EXPIRED: 'EXPIRED',
  REPLAY: 'REPLAY',
  RECIPIENT_NOT_ALLOWED: 'RECIPIENT_NOT_ALLOWED',
  PURPOSE_NOT_ALLOWED: 'PURPOSE_NOT_ALLOWED',
  PER_PAYMENT_CAP: 'PER_PAYMENT_CAP',
  TOTAL_CAP: 'TOTAL_CAP',
  VELOCITY_CAP: 'VELOCITY_CAP',
});

export function fingerprint(value) {
  // Demo fingerprint only (cyrb53). Production receipts should be signed.
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export class MandateEngine {
  constructor(mandate) {
    this.mandate = {
      id: mandate.id,
      agent: mandate.agent,
      totalCapCents: mandate.totalCapCents,
      perPaymentCapCents: mandate.perPaymentCapCents,
      velocityCapCents: mandate.velocityCapCents,
      velocityWindowMs: mandate.velocityWindowMs ?? 60_000,
      recipients: new Set(mandate.recipients),
      purposes: new Set(mandate.purposes),
      expiresAt: mandate.expiresAt,
      revoked: false,
    };
    this.spentCents = 0;
    this.nonces = new Set();
    this.ledger = [];
    this.queue = Promise.resolve();
    this.seq = 0;
  }

  revoke() { this.mandate.revoked = true; }
  get remainingCents() { return this.mandate.totalCapCents - this.spentCents; }

  // Serialized: each decision sees all prior reservations. This is the
  // concurrency control a per-payment cap alone does not provide.
  authorize(request, now = Date.now()) {
    const run = () => this.#decide(request, now);
    const result = this.queue.then(run, run);
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }

  #decide(req, now) {
    const m = this.mandate;
    const reasons = [];
    if (!Number.isInteger(req.amountCents) || req.amountCents <= 0) reasons.push(Reason.INVALID_AMOUNT);
    if (m.revoked) reasons.push(Reason.REVOKED);
    if (now > m.expiresAt) reasons.push(Reason.EXPIRED);
    if (!req.nonce || this.nonces.has(req.nonce)) reasons.push(Reason.REPLAY);
    if (!m.recipients.has(req.recipient)) reasons.push(Reason.RECIPIENT_NOT_ALLOWED);
    if (!m.purposes.has(req.purpose)) reasons.push(Reason.PURPOSE_NOT_ALLOWED);
    if (Number.isInteger(req.amountCents)) {
      if (req.amountCents > m.perPaymentCapCents) reasons.push(Reason.PER_PAYMENT_CAP);
      if (this.spentCents + req.amountCents > m.totalCapCents) reasons.push(Reason.TOTAL_CAP);
      const windowStart = now - m.velocityWindowMs;
      const recent = this.ledger
        .filter(e => e.approved && e.at > windowStart)
        .reduce((sum, e) => sum + e.amountCents, 0);
      if (recent + req.amountCents > m.velocityCapCents) reasons.push(Reason.VELOCITY_CAP);
    }

    const approved = reasons.length === 0;
    if (approved) {
      this.spentCents += req.amountCents;
      this.nonces.add(req.nonce);
    }
    const entry = {
      seq: ++this.seq,
      at: now,
      mandateId: m.id,
      agent: m.agent,
      nonce: req.nonce ?? null,
      recipient: req.recipient,
      purpose: req.purpose,
      amountCents: req.amountCents,
      approved,
      reasons: approved ? [Reason.APPROVED] : reasons,
      spentAfterCents: this.spentCents,
      remainingAfterCents: this.remainingCents,
      settlement: approved ? 'AUTHORIZED_NOT_SETTLED' : 'NOT_SENT',
    };
    entry.receiptId = 'rcpt_' + fingerprint(entry);
    this.ledger.push(entry);
    return entry;
  }

  // Selective disclosure: same receipt, three views.
  disclose(entry, view = 'public') {
    const base = {
      receiptId: entry.receiptId,
      mandateId: entry.mandateId,
      decision: entry.approved ? 'APPROVED' : 'BLOCKED',
      reasons: entry.reasons,
      at: new Date(entry.at).toISOString(),
      settlement: entry.settlement,
    };
    if (view === 'public') return { ...base, recipient: 'hidden', amount: 'hidden', purpose: 'hidden' };
    if (view === 'auditor') return {
      ...base,
      recipientFingerprint: fingerprint(entry.recipient),
      purpose: entry.purpose,
      amountBucket: entry.amountCents <= 500 ? '<= $5' : entry.amountCents <= 2500 ? '$5-$25' : '> $25',
      mandateCompliant: entry.approved,
    };
    return { ...base, recipient: entry.recipient, purpose: entry.purpose, amountCents: entry.amountCents, nonce: entry.nonce, spentAfterCents: entry.spentAfterCents, remainingAfterCents: entry.remainingAfterCents };
  }
}

export const demoMandate = (now = Date.now()) => ({
  id: 'mandate_creator_payouts',
  agent: 'payout-agent-01',
  totalCapCents: 5000,        // $50 total
  perPaymentCapCents: 500,    // $5 each
  velocityCapCents: 2000,     // $20 per minute
  velocityWindowMs: 60_000,
  recipients: ['payaddr:creator-alice', 'payaddr:creator-bob'],
  purposes: ['creator-payout', 'research-bounty'],
  expiresAt: now + 7 * 24 * 3600_000,
});
