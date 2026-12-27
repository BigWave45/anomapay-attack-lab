import { MandateEngine, demoMandate } from '../src/policy.js';

let engine, lastRequest = null, lastEntry = null, view = 'public', counter = 0;
const $ = id => document.getElementById(id);
const money = c => '$' + (c / 100).toFixed(2);

function reset() {
  engine = new MandateEngine(demoMandate());
  lastRequest = lastEntry = null; counter = 0;
  $('status').textContent = 'ACTIVE';
  render();
}
function render() {
  $('spent').textContent = money(engine.spentCents);
  $('remaining').textContent = money(engine.remainingCents);
  $('blocked').textContent = engine.ledger.filter(e => !e.approved).length;
  $('meterFill').style.width = (engine.spentCents / engine.mandate.totalCapCents * 100) + '%';
  const rows = [...engine.ledger].reverse().slice(0, 30).map(e =>
    `<div class="entry ${e.approved ? 'ok' : 'no'}"><span><b>${e.approved ? 'APPROVED' : 'BLOCKED'}</b> ${money(e.amountCents)} → ${e.recipient.replace('payaddr:', '')}<br><small>${e.purpose} · ${e.receiptId}</small></span><span class="reasons">${e.reasons.join(', ')}<br><small>remaining ${money(e.remainingAfterCents)}</small></span></div>`).join('');
  $('ledger').innerHTML = rows || '<p class="muted">No attempts yet. Fire the concurrent attack.</p>';
  $('receipt').textContent = lastEntry ? JSON.stringify(engine.disclose(lastEntry, view), null, 2) : 'Run an attempt to generate a receipt.';
}
const fresh = over => ({ nonce: 'nonce-' + (++counter) + '-' + Date.now(), recipient: 'payaddr:creator-alice', purpose: 'creator-payout', amountCents: 500, ...over });
async function attempt(req, now) { lastRequest = req; lastEntry = await engine.authorize(req, now); render(); return lastEntry; }

const attacks = {
  legit: () => attempt(fresh()),
  concurrent: async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => engine.authorize(fresh())));
    lastEntry = results[results.length - 1]; render();
  },
  replay: () => attempt(lastRequest ? { ...lastRequest } : fresh({ nonce: 'replay-demo' })).then(() => lastRequest && attempt({ ...lastRequest })),
  recipient: () => attempt(fresh({ recipient: 'payaddr:attacker' })),
  purpose: () => attempt(fresh({ purpose: 'gambling' })),
  velocity: async () => { for (let i = 0; i < 6; i++) lastEntry = await engine.authorize(fresh()); render(); },
  expired: () => attempt(fresh(), Date.now() + 8 * 24 * 3600_000),
};
document.querySelectorAll('[data-attack]').forEach(b => b.addEventListener('click', () => attacks[b.dataset.attack]()));
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  view = b.dataset.view;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === b));
  render();
}));
$('revoke').addEventListener('click', () => { engine.revoke(); $('status').textContent = 'REVOKED'; render(); });
$('reset').addEventListener('click', reset);
reset();

fetch('/api/health').then(r=>r.json()).then(d=>{$('backendStatus').textContent=JSON.stringify(d,null,2)}).catch(()=>{$('backendStatus').textContent='Static fallback: backend API not attached on this host. Policy demo only; no settlement.'});
