// فقط برای پیش‌نمایش آزمایشی؛ هیچ پرداخت یا تحویلی انجام نمی‌شود.
const ORDER_API_URL = 'https://uc-nazari.modivg0.workers.dev/order';
const select = document.getElementById('package');
const result = document.getElementById('result');

const ERROR_MESSAGES = {
  origin_not_allowed: 'دامنه سایت در تنظیمات ALLOWED_ORIGIN با آدرس سایت یکسان نیست.',
  server_config_missing: 'تنظیمات Worker ناقص است؛ نام و نوع متغیرها باید بررسی شود.',
  invalid_json: 'اطلاعات ارسالی معتبر نیست.',
  invalid_request: 'شناسه نمونه یا بسته انتخاب‌شده معتبر نیست.',
  turnstile_rejected: 'تأیید امنیتی رد شد؛ صفحه را تازه‌سازی و دوباره امتحان کن.',
  turnstile_unavailable: 'سرویس تأیید امنیتی موقتاً پاسخ نمی‌دهد.',
  telegram_send_failed: 'Worker درخواست را دریافت کرد، اما تلگرام پیام را نپذیرفت.',
  internal_error: 'در Worker خطای داخلی رخ داد.'
};

document.querySelectorAll('.pack').forEach(card => card.addEventListener('click', () => {
  select.value = card.dataset.uc;
  document.querySelectorAll('.pack').forEach(item => item.classList.remove('active'));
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
    result.textContent = 'برای آزمایش، یک شناسه ساختگی ۵ تا ۲۰ رقمی وارد کن.';
    return;
  }
  if (!['60','325','660','1800'].includes(uc)) {
    result.textContent = 'لطفاً یکی از بسته‌های نمونه را انتخاب کن.';
    return;
  }
  if (!window.turnstile) {
    result.textContent = 'سرویس تأیید امنیتی بارگذاری نشده؛ صفحه را تازه‌سازی کن.';
    return;
  }
  const captcha = window.turnstile.getResponse();
  if (!captcha) {
    result.textContent = 'لطفاً تأیید امنیتی را کامل کن.';
    return;
  }

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  result.textContent = 'در حال ارسال پیام آزمایشی...';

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
      throw new Error('پاسخ Worker قابل‌خواندن نیست (HTTP ' + response.status + ').');
    }

    if (!response.ok || !data.ok) {
      const code = data.error || 'internal_error';
      throw new Error((ERROR_MESSAGES[code] || ('خطای سرور: ' + code)) + ' کد HTTP: ' + response.status);
    }

    result.textContent = 'پیام آزمایشی به مدیر ارسال شد. کد پیگیری: ' + data.reference;
    form.reset();
    document.querySelectorAll('.pack').forEach(item => item.classList.remove('active'));
    window.turnstile.reset();
  } catch (error) {
    console.error('UC NAZARI test request failed:', error);
    result.textContent = error instanceof TypeError
      ? 'اتصال مرورگر به Worker برقرار نشد؛ اتصال اینترنت و تنظیم CORS را بررسی کن.'
      : (error.message || 'خطای ناشناخته در ارسال پیام.');
    if (window.turnstile) window.turnstile.reset();
  } finally {
    submit.disabled = false;
  }
});

document.getElementById('year').textContent = new Date().getFullYear();
