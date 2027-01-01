// تنظیمات عمومی؛ این مقادیر محرمانه نیستند.
const ORDER_API_URL = 'https://uc-nazari.modivg0.workers.dev/order';
const select = document.getElementById('package');
const result = document.getElementById('result');

const ERROR_MESSAGES = {
  origin_not_allowed: 'دامنه سایت در تنظیمات ALLOWED_ORIGIN با آدرس سایت یکسان نیست.',
  server_config_missing: 'یکی از تنظیمات Worker ناقص است؛ نام و نوع متغیرها را بررسی کنید.',
  invalid_json: 'اطلاعات ارسالی معتبر نیست.',
  invalid_request: 'شناسه بازیکن یا بسته انتخاب‌شده معتبر نیست.',
  turnstile_rejected: 'تأیید امنیتی رد شد؛ صفحه را تازه‌سازی و دوباره تأیید کنید.',
  turnstile_unavailable: 'سرویس تأیید امنیتی موقتاً پاسخ نمی‌دهد.',
  telegram_send_failed: 'درخواست به Worker رسید، اما تلگرام پیام را نپذیرفت. BOT_TOKEN، ADMIN_ID و شروع‌کردن ربات توسط مدیر باید بررسی شوند.',
  internal_error: 'در Worker خطای داخلی رخ داد.'
};

document.querySelectorAll('.pack').forEach(card => card.addEventListener('click', () => {
  select.value = card.dataset.uc;
  document.querySelectorAll('.pack').forEach(x => x.classList.remove('active'));
  card.classList.add('active');
  document.getElementById('order').scrollIntoView({behavior:'smooth'});
}));

document.getElementById('orderForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const playerId = document.getElementById('player').value.trim();
  const uc = select.value;
  const note = document.getElementById('note').value.trim();

  if (!/^\d{5,20}$/.test(playerId)) {
    result.textContent = 'شناسه بازیکن باید فقط شامل ۵ تا ۲۰ رقم باشد.';
    return;
  }
  if (!['60','325','660','1800'].includes(uc)) {
    result.textContent = 'لطفاً یکی از بسته‌های موجود را انتخاب کنید.';
    return;
  }
  if (!window.turnstile) {
    result.textContent = 'سرویس تأیید امنیتی بارگذاری نشده است. صفحه را تازه‌سازی کنید.';
    return;
  }
  const captcha = window.turnstile.getResponse();
  if (!captcha) {
    result.textContent = 'لطفاً تأیید امنیتی را کامل کنید.';
    return;
  }

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  result.textContent = 'در حال ارسال درخواست...';

  try {
    const response = await fetch(ORDER_API_URL, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({playerId, uc:Number(uc), note, turnstileToken:captcha})
    });

    const raw = await response.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error('پاسخ Worker قابل‌خواندن نیست (HTTP ' + response.status + '). کد پاسخ را به پشتیبانی بدهید.');
    }

    if (!response.ok || !data.ok) {
      const code = data.error || 'internal_error';
      throw new Error((ERROR_MESSAGES[code] || ('خطای سرور: ' + code)) + ' کد HTTP: ' + response.status);
    }

    result.textContent = 'درخواست آزمایشی به مدیر ارسال شد. کد پیگیری: ' + data.reference;
    form.reset();
    document.querySelectorAll('.pack').forEach(x => x.classList.remove('active'));
    if (window.turnstile) window.turnstile.reset();
  } catch (error) {
    console.error('UC NAZARI order request failed:', error);
    result.textContent = error instanceof TypeError
      ? 'اتصال مرورگر به Worker برقرار نشد (خطای شبکه یا CORS). آدرس Worker و ALLOWED_ORIGIN باید بررسی شوند.'
      : (error.message || 'خطای ناشناخته در ارسال درخواست.');
    if (window.turnstile) window.turnstile.reset();
  } finally {
    submit.disabled = false;
  }
});

document.getElementById('year').textContent = new Date().getFullYear();
