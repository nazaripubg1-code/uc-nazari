// تنظیمات عمومی؛ این مقادیر محرمانه نیستند.
const ORDER_API_URL = 'https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev/order';
const select = document.getElementById('package');
const result = document.getElementById('result');

document.querySelectorAll('.pack').forEach(card => card.addEventListener('click', () => {
  select.value = card.dataset.uc;
  document.querySelectorAll('.pack').forEach(x => x.classList.remove('active'));
  card.classList.add('active');
  document.getElementById('order').scrollIntoView({behavior:'smooth'});
}));

document.getElementById('orderForm').addEventListener('submit', async event => {
  event.preventDefault();
  const playerId = document.getElementById('player').value.trim();
  const uc = select.value;
  const note = document.getElementById('note').value.trim();

  if (!/^\d{5,20}$/.test(playerId)) {
    result.textContent = 'شناسه بازیکن باید فقط شامل ۵ تا ۲۰ رقم باشد.';
    return;
  }
  if (!['60','325','660','1800'].includes(uc)) {
    result.textContent = 'لطفاً یکی از بسته‌های موجود را انتخاب کن.';
    return;
  }
  if (ORDER_API_URL.includes('YOUR-WORKER-NAME') || !window.turnstile) {
    result.textContent = 'اتصال تلگرام هنوز راه‌اندازی نشده است. تنظیمات Worker و Turnstile باید تکمیل شود.';
    return;
  }
  const captcha = window.turnstile.getResponse();
  if (!captcha) {
    result.textContent = 'لطفاً تأیید امنیتی را کامل کن.';
    return;
  }

  const submit = event.currentTarget.querySelector('button[type="submit"]');
  submit.disabled = true;
  result.textContent = 'در حال ارسال درخواست...';
  try {
    const response = await fetch(ORDER_API_URL, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({playerId, uc:Number(uc), note, turnstileToken:captcha})
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || 'ارسال انجام نشد');
    result.textContent = 'درخواست با موفقیت برای مدیر فروشگاه ارسال شد. کد پیگیری: ' + data.reference;
    event.currentTarget.reset();
    document.querySelectorAll('.pack').forEach(x => x.classList.remove('active'));
    if (window.turnstile) window.turnstile.reset();
  } catch (error) {
    result.textContent = 'ارسال درخواست ناموفق بود. لطفاً بعداً دوباره تلاش کن.';
    if (window.turnstile) window.turnstile.reset();
  } finally {
    submit.disabled = false;
  }
});
document.getElementById('year').textContent = new Date().getFullYear();