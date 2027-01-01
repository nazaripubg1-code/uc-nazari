const ALLOWED_PACKAGES = new Set([60, 325, 660, 1800]);

function corsHeaders(origin, allowedOrigin) {
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!env.ALLOWED_ORIGIN || origin !== env.ALLOWED_ORIGIN) {
      return new Response('Forbidden', {status:403});
    }
    const headers = corsHeaders(origin, env.ALLOWED_ORIGIN);
    if (request.method === 'OPTIONS') return new Response(null, {status:204, headers});
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/order') {
      return Response.json({ok:false,error:'Not found'}, {status:404,headers});
    }

    try {
      const body = await request.json();
      const playerId = String(body.playerId || '').trim();
      const uc = Number(body.uc);
      const note = String(body.note || '').trim().slice(0,300);
      const turnstileToken = String(body.turnstileToken || '');
      if (!/^\\d{5,20}$/.test(playerId) || !ALLOWED_PACKAGES.has(uc) || !turnstileToken) {
        return Response.json({ok:false,error:'Invalid request'}, {status:400,headers});
      }

      const verifyBody = new FormData();
      verifyBody.append('secret', env.TURNSTILE_SECRET);
      verifyBody.append('response', turnstileToken);
      const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method:'POST', body:verifyBody
      });
      const verificationResult = await verification.json();
      if (!verificationResult.success) {
        return Response.json({ok:false,error:'Security check failed'}, {status:403,headers});
      }

      const reference = crypto.randomUUID().slice(0,8).toUpperCase();
      const message = [
        '🛎 درخواست جدید از سایت UC NAZARI',
        'کد پیگیری: ' + reference,
        'Player ID: ' + playerId,
        'بسته: ' + uc + ' UC',
        'توضیحات: ' + (note || 'ندارد'),
        'وضعیت: در انتظار بررسی مدیر',
        '',
        'این درخواست پرداخت یا تحویل را تأیید نمی‌کند.'
      ].join('\\n');

      const telegramResponse = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/sendMessage', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({chat_id:env.ADMIN_ID, text:message})
      });
      const telegramResult = await telegramResponse.json();
      if (!telegramResponse.ok || !telegramResult.ok) {
        return Response.json({ok:false,error:'Telegram delivery failed'}, {status:502,headers});
      }
      return Response.json({ok:true,reference}, {status:200,headers});
    } catch (_) {
      return Response.json({ok:false,error:'Bad request'}, {status:400,headers});
    }
  }
};