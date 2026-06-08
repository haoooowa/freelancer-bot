const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'fanqie-auth-v2.json';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Load saved auth
  if (fs.existsSync(AUTH_FILE)) {
    const auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
    await ctx.addCookies(auth.cookies || []);
  }

  await page.goto('https://fanqienovel.com/main/writer/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(5000);

  // Check login
  if (page.url().includes('login')) {
    console.log('🔐 需要登录。浏览器已打开，请扫码或验证码登录。等待3分钟...');
    for (let i = 0; i < 180; i++) {
      await sleep(1000);
      try {
        if (!page.url().includes('login')) break;
      } catch {}
      if (i % 20 === 0 && i > 0) process.stdout.write((i/60).toFixed(0) + 'm ');
    }
    console.log('');
  }

  if (page.url().includes('login')) {
    console.log('❌ 未登录。请重试。');
    await browser.close();
    return;
  }

  console.log('✅ 已登录');

  // Save auth
  const cookies = await ctx.cookies();
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ cookies }));

  // 1. Click 创建新书
  console.log('📝 创建新书...');
  const createClicked = await page.evaluate(function() {
    var els = document.querySelectorAll('span, a, div');
    for (var i = 0; i < els.length; i++) {
      if ((els[i].textContent || '').trim() === '创建新书') {
        els[i].click();
        return true;
      }
    }
    return false;
  });
  console.log('创建按钮点击: ' + createClicked);
  await sleep(5000);

  // 2. Fill book form
  console.log('填写表单...');
  const fillMap = {
    '书名': '重生之商业帝国',
    'bookName': '重生之商业帝国',
    'title': '重生之商业帝国',
    '简介': '陈默一觉醒来回到2006年。比特币还没诞生，淘宝刚成立三年。他不记得彩票号码，但他记得未来每一个风口。这辈子，他不会再搞砸了。',
    'description': '陈默一觉醒来回到2006年。比特币还没诞生，淘宝刚成立三年。他不记得彩票号码，但他记得未来每一个风口。这辈子，他不会再搞砸了。',
    'intro': '陈默一觉醒来回到2006年。比特币还没诞生，淘宝刚成立三年。他不记得彩票号码，但他记得未来每一个风口。这辈子，他不会再搞砸了。',
  };

  // Fill all inputs and textareas
  var allInputs = await page.locator('input:not([type="hidden"]), textarea');
  var count = await allInputs.count();
  for (var i = 0; i < count; i++) {
    var el = allInputs.nth(i);
    var name = await el.getAttribute('name') || await el.getAttribute('placeholder') || '';
    var val = fillMap[name];
    if (val) {
      try {
        await el.click();
        await sleep(200);
        await el.fill(val);
        console.log('  ✓ ' + name + ': ' + val.slice(0, 40));
      } catch {}
    }
  }

  // 3. Screenshot
  await page.screenshot({ path: 'fanqie-book-form.png' });
  console.log('\n📸 截图: fanqie-book-form.png');
  console.log('📌 浏览器打开中。选择分类后点提交，然后告诉我。');

  await new Promise(function() {});
}

main().catch(function(e) { console.error(e.message); process.exit(1); });
