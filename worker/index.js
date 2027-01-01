const ALLOWED_PACKAGES = new Set([60, 325, 660, 1800]);

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    // Only rejected requests receive an echoed Origin so the website can display
    // a useful diagnostic. No order is processed unless the exact allowlist matches.
    if (!env.ALLOWED_ORIGIN) {
      return json({ok:false,error:'server_config_missing'}, 500, headers);
    }
    if (!origin || origin !== env.ALLOWED_ORIGIN) {
      return json({ok:false,error:'origin_not_allowed'}, 403, headers);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {status:204, headers});
    }
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/order') {
      return json({ok:false,error:'not_found'}, 404, headers);
    }

    if (!env.TURNSTILE_SECRET || !env.BOT_TOKEN || !env.ADMIN_ID) {
      console.error('worker_config_missing');
      return json({ok:false,error:'server_config_missing'}, 500, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ok:false,error:'invalid_json'}, 400, headers);
    }

    const playerId = String(body.playerId || '').trim();
    const uc = Number(body.uc);
    const note = String(body.note || '').trim().slice(0,300);
    const turnstileToken = String(body.turnstileToken || '');

    if (!/^\d{5,20}$/.test(playerId) || !ALLOWED_PACKAGES.has(uc) || !turnstileToken) {
      return json({ok:false,error:'invalid_request'}, 400, headers);
    }

    let verificationResult;
    try {
      const verifyBody = new FormData();
      verifyBody.append('secret', env.TURNSTILE_SECRET);
      verifyBody.append('response', turnstileToken);
      const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method:'POST',
        body:verifyBody
      });
      if (!verification.ok) {
        console.error('turnstile_http_error', verification.status);
        return json({ok:false,error:'turnstile_unavailable'}, 502, headers);
      }
      verificationResult = await verification.json();
    } catch (error) {
      console.error('turnstile_request_error', String(error && error.name || 'Error'));
      return json({ok:false,error:'turnstile_unavailable'}, 502, headers);
    }

    if (!verificationResult.success) {
      console.error('turnstile_rejected', (verificationResult['error-codes'] || []).join(','));
      return json({ok:false,error:'turnstile_rejected'}, 403, headers);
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
    ].join('\n');

    let telegramResponse;
    let telegramResult;
    try {
      telegramResponse = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/sendMessage', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({chat_id:env.ADMIN_ID, text:message})
      });
      telegramResult = await telegramResponse.json();
    } catch (error) {
      console.error('telegram_request_error', String(error && error.name || 'Error'));
      return json({ok:false,error:'telegram_send_failed'}, 502, headers);
    }

    if (!telegramResponse.ok || !telegramResult.ok) {
      console.error('telegram_send_failed', telegramResponse.status, telegramResult.error_code || 'unknown');
      return json({ok:false,error:'telegram_send_failed'}, 502, headers);
    }

    return json({ok:true,reference}, 200, headers);
  }
};
