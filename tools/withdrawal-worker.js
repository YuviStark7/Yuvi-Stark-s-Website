// Withdrawal relay for yuvistark.com, deployed as a Cloudflare Worker of its own.
//
// The page at /withdraw/ posts { name, order, email, lang } here when someone
// presses "Confirm withdrawal". This sends two emails in one go:
//   1. to the customer, the receipt the law asks for: what they sent, and the
//      date and time it arrived (Consumer Code art. 54-bis);
//   2. to the shop, the same details with the date by which to refund.
// Either both are accepted for sending or neither is, and the page only says
// "sent" after this Worker has said so. It stores nothing and logs no name,
// address or order.
//
// Setup, once:
//   1. resend.com: create an account, add the domain yuvistark.com and put the
//      records it shows into the domain's DNS. They sit beside the ones the
//      mailbox already uses and do not replace them.
//   2. resend.com > API keys: create one with "Sending access" only.
//   3. Cloudflare > Workers & Pages > Create Worker, name it
//      yuvistark-withdrawal, and paste this file in.
//   4. That Worker > Settings > Variables and Secrets > Add, type Secret:
//        RESEND_API_KEY     the key from step 2
//      The key lives only there, never in this file, which is public.
//   5. Put the Worker's address in WITHDRAW_API in withdraw/index.html.

const FROM            = 'Yuvi Stark <hey@yuvistark.com>';
const SHOP_EMAIL      = 'hey@yuvistark.com';
const ALLOWED_ORIGINS = ['https://yuvistark.com', 'https://www.yuvistark.com'];
const EMAIL           = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/;
const LINK            = /https?:|www\.|[<>]/i;   // same rule as the page
const MAX             = { name: 120, order: 300, email: 254 };
const REFUND_DAYS     = 14;

// The receipt goes to an address a stranger types, so one visitor may not send
// many, nor may one address be sent many. Held in memory only, for ten minutes, and never written anywhere.
const WINDOW = 10 * 60 * 1000, PER_WINDOW = 6;
const recent = new Map();
function tooMany(ip, now){
  for(const [k, v] of recent) if(now - v[v.length - 1] > WINDOW) recent.delete(k);
  const hits = (recent.get(ip) || []).filter(t => now - t < WINDOW);
  if(hits.length >= PER_WINDOW) return true;
  recent.set(ip, [...hits, now]);
  return false;
}

const clean = v => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
const esc   = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const day  = (d, lang) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
const hour = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);

// One list of parts makes both the plain and the formatted version, so the two
// can never say different things. A string is a paragraph, a pair is a labelled
// detail, { h } a small heading.
const asText = parts => parts.map(p => Array.isArray(p) ? `${p[0]}: ${p[1]}` : p.h ? `\n${p.h}` : `\n${p}`)
  .join('\n').trim() + '\n';
const asHTML = (parts, lang) => `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>`
  + `<body style="margin:0;background:#fff;color:#0a0a0a;font:16px/1.65 Helvetica,Arial,sans-serif"><div style="max-width:560px;margin:0 auto;padding:36px 22px 48px">`
  + `<p style="margin:0 0 34px;font-size:13px;font-weight:700;letter-spacing:2px">YUVI STARK</p>`
  + parts.map(p => Array.isArray(p)
      ? `<p style="margin:0;padding:11px 0;border-top:1px solid #e3e3e3"><span style="display:block;font-size:13px;color:#666">${esc(p[0])}</span>${esc(p[1])}</p>`
      : p.h ? `<h2 style="margin:34px 0 10px;font-size:18px;line-height:1.3">${esc(p.h)}</h2>`
      : `<p style="margin:0 0 14px">${esc(p)}</p>`).join('')
  + `</div></body></html>`;

export function letters({ name, order, email, lang }, at){
  const by = new Date(at.getTime() + REFUND_DAYS * 864e5);
  const it = lang === 'it';
  const when = it ? `${day(at, 'it')}, ore ${hour(at)} (ora italiana)` : `${day(at, 'en')} at ${hour(at)} (Italian time)`;

  const receipt = it ? {
    subject: `Ricevuta del Suo recesso, ${day(at, 'it')}`,
    parts: [
      'Abbiamo ricevuto la Sua dichiarazione di recesso. Questa è la ricevuta: La preghiamo di conservarla.',
      { h: 'La Sua dichiarazione' },
      'Con la presente notifico il recesso dal mio contratto relativo all’ordine indicato qui sotto.',
      ['Ordine', order], ['Nome', name], ['Email', email], ['Inviata il', when],
      { h: 'Cosa succede ora' },
      'Le scriveremo con l’indirizzo per la restituzione. Rispedisca quanto ricevuto entro 14 giorni da oggi; le spese di restituzione sono a Suo carico. Se l’ordine non è ancora arrivato, ce lo dica rispondendo a questa email.',
      'La rimborsiamo entro 14 giorni da oggi, con lo stesso mezzo di pagamento usato per l’acquisto. Possiamo attendere di aver ricevuto il pacco, o la prova che lo ha rispedito.',
      'Se qualcosa non è corretto, risponda a questa email.',
      'Yuvi Stark, yuvistark.com'
    ]
  } : {
    subject: `Receipt of your withdrawal, ${day(at, 'en')}`,
    parts: [
      'We have received your withdrawal. This is your receipt, so please keep it.',
      { h: 'What you sent' },
      'I hereby give notice that I withdraw from my contract for the order below.',
      ['Order', order], ['Name', name], ['Email', email], ['Sent on', when],
      { h: 'What happens now' },
      'We will write to you with the address for the return. Send back what you received within 14 days of today; you pay the return postage. If the order has not arrived yet, tell us by replying to this email.',
      'We refund you within 14 days of today, with the same payment method you used. We may wait until the parcel is back, or until you show that you have sent it.',
      'If anything here is wrong, reply to this email.',
      'Yuvi Stark, yuvistark.com'
    ]
  };

  const notice = {
    subject: `Withdrawal received: ${order.slice(0, 60)}`,
    parts: [
      'Someone has withdrawn from an order through the website. Their receipt has been sent.',
      ['Order', order], ['Name', name], ['Email', email], ['Sent on', `${day(at, 'en')} at ${hour(at)} (Italian time)`], ['Language', it ? 'Italian' : 'English'],
      { h: 'What to do' },
      'Find the order in Shopify and check that the name and email match, and that it is not a commission.',
      'Reply to this email, which goes to them, with the address for the return. If the order has not been sent yet, do not send it.',
      `Refund the full price and the standard delivery by ${day(by, 'en')}. You may wait until the parcel is back, or until they show that they have sent it.`
    ]
  };

  return [
    { from: FROM, to: [email], reply_to: SHOP_EMAIL, subject: receipt.subject, text: asText(receipt.parts), html: asHTML(receipt.parts, it ? 'it' : 'en') },
    { from: FROM, to: [SHOP_EMAIL], reply_to: email, subject: notice.subject, text: asText(notice.parts), html: asHTML(notice.parts, 'en') }
  ];
}

export default {
  async fetch(request, env){
    const origin  = request.headers.get('Origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin' : allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age'      : '86400',
      'Vary'                        : 'Origin'
    };
    const reply = (status, body) => new Response(JSON.stringify(body),
      { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if(request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if(request.method !== 'POST')    return reply(405, { ok: false, error: 'method' });
    if(!allowed)                     return reply(403, { ok: false, error: 'origin' });

    let data;
    try { data = await request.json(); } catch(e){ data = null; }
    if(!data || typeof data !== 'object') return reply(400, { ok: false, error: 'bad_request' });

    const said = { name: clean(data.name), order: clean(data.order), email: clean(data.email), lang: data.lang === 'it' ? 'it' : 'en' };
    for(const k of ['name', 'order', 'email'])
      if(!said[k] || said[k].length > MAX[k]) return reply(400, { ok: false, error: k });
    if(!EMAIL.test(said.email)) return reply(400, { ok: false, error: 'email' });
    if(LINK.test(said.name))    return reply(400, { ok: false, error: 'name' });
    if(LINK.test(said.order))   return reply(400, { ok: false, error: 'order' });

    const at = new Date();
    if([request.headers.get('CF-Connecting-IP') || 'unknown', said.email.toLowerCase()].some(who => tooMany(who, at.getTime())))
      return reply(429, { ok: false, error: 'busy' });

    // Pasting into the dashboard easily picks up a stray space or line break.
    const key = String((env && env.RESEND_API_KEY) || '').trim();
    if(!key){ console.log('withdrawal relay: RESEND_API_KEY is not set on this Worker'); return reply(502, { ok: false, error: 'upstream' }); }

    try {
      const res = await fetch('https://api.resend.com/emails/batch', {
        method : 'POST',
        // strict: if one of the two is refused, neither is sent
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'x-batch-validation': 'strict' },
        body   : JSON.stringify(letters(said, at))
      });
      const out = await res.json().catch(() => null);
      if(!res.ok || !out || !Array.isArray(out.data) || out.data.length !== 2){
        // the error's name only ("validation_error"): its message can repeat an address
        console.log('withdrawal relay: email service answered', res.status, (out && out.name) || 'no detail');
        return reply(502, { ok: false, error: 'upstream' });
      }
    } catch(err){
      console.log('withdrawal relay: email service unreachable');
      return reply(502, { ok: false, error: 'upstream' });
    }
    return reply(200, { ok: true, at: at.toISOString() });
  }
};
