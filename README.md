# AnomaPay Attack Lab

**Private agent payouts that cannot overspend.**

- Demo: https://bigwave45.github.io/anomapay-attack-lab/
- Repository: https://github.com/BigWave45/anomapay-attack-lab

BNB Chain Privacy Hackathon, AnomaPay track. Deadline 15 January 2027, 23:59 UTC.

## Problem

Private payment rails hide the payment. They do not answer who authorised an
agent, how much it may spend in total, how fast, for what purpose, to whom,
until when, or how the owner proves and revokes that authority.

A per-payment cap is not control. Twenty concurrent payments under a $5 cap
can drain $100 against a $50 intention if nothing reserves the total.

## What this proves

The owner sets a mandate: $50 total, $5 per payment, $20 per minute, approved
recipients, approved purposes, seven-day expiry, revocation switch.

The Attack Lab then tries to break it:

- 20 concurrent $5 payments: only the authorised total passes.
- Replay of the same nonce: blocked.
- Attacker recipient: blocked.
- Spend outside purpose: blocked.
- Fast drain past velocity limit: blocked.
- Expired or revoked mandate: fails closed.

Every decision produces a selective-disclosure receipt. Public view shows the
decision only. Auditor view shows purpose, amount bucket and mandate
compliance. Owner view shows everything.

## Run it

```bash
npm test     # policy engine test suite
npm start    # http://localhost:4173
```

No dependencies. Node 22+.

## Architecture

- `src/policy.js` — mandate engine. Integer cents, serialized authorization
  queue, atomic budget reservation, reason codes, receipts, disclosure views.
- `test/policy.test.js` — total/velocity/recipient/purpose/expiry/revocation/
  replay/concurrency/disclosure tests.
- `public/` — demo app. Runs the same engine in the browser.
- `server.js` — zero-dependency static server.

Concurrency control: each authorization runs through a serialized queue and
reserves budget before returning, so parallel agent requests see each other's
reservations. Blocked attempts consume neither budget nor nonce.

## Privacy map

Shielded transfer hides sender, receiver and amount from public observers.
Shielding and unshielding edges stay visible. Proving services temporarily
see witness metadata but cannot spend; authority stays with owner keys. The
demo shows this map on the decision screen instead of overclaiming privacy.

## Settlement seam, honest status

Status: `AUTHORIZED_NOT_SETTLED`.

This MVP proves the authority layer. It does not fake a transaction hash.
Live shielded settlement through AnomaPay requires Heliax backend, indexer
and Envio credentials. With credentials, an authorised request hands off to
the Anoma App SDK (`@anomaorg/anoma-app-sdk`) settlement adapter: keyring and
Pay Address identity first, shielded transfer second, receipt updated with
the real settlement reference. Until then, no payment is claimed as settled
and no mainnet funds move.

## Why AnomaPay is the mechanism

Remove AnomaPay and the product breaks: the mandate exists to govern private
payouts, the receipt exists because the public chain cannot show compliance,
and selective disclosure exists because privacy without proof does not satisfy
an auditor. Privacy hides the payment. The mandate proves authority.

## Disclosure

LLM-assisted build, human-directed concept, research and review. The track
explicitly welcomes LLM-assisted projects. Prior Resonance agent-payment
research informed the mandate design; this app is new work for the track.

## Next steps before submission

1. Confirm HackQuest terms: prize split, Nigeria payout eligibility, KYC.
2. Request Heliax credentials for live settlement adapter.
3. Add Anoma SDK keyring and Pay Address generation/validation.
4. Record video pitch and draft X post for approval.

## Stage 2 implemented

- Real `@anomaorg/anoma-app-sdk@2.0.1` local keyring and Pay Address generation/validation in `src/anoma.js`.
- Node backend in `server.js`: `/api/health`, `/api/validate-address`, `/api/authorize`, `/api/verify-receipt`, `/api/reset`, `/api/revoke`.
- Ed25519 signed receipts in `src/receipts.js`; tampering fails verification.
- GitHub Pages remains static fallback and labels backend absence. Run `npm start` for backend mode.
- Settlement remains `AUTHORIZED_NOT_SETTLED`. No chain transaction, no fake hash.

Credential route: Anoma docs say contact Heliax for backend/indexer/Envio credentials. HackQuest forum is a visible participant route, and BNB Hack Telegram is builder support. Request privately; never post secrets. Ask prize split, Nigeria payout eligibility, KYC, sandbox chain/tokens/limits, Permit2 and forwarder details. Terms not publicly confirmed in checked BNB page.
