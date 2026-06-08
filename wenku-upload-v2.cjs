// 百度文库上传 v2 — 稳定版
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const REPORTS_DIR = path.join(__dirname, 'wenku-output');
const AUTH_FILE = 'wenku-auth.json';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  const reports = fs.readdirSync(REPORTS_DIR).filter(f => f.endsWith('.doc'));
  console.log('Reports: ' + reports.length);

  // Check auth
  let auth = null;
  if (fs.existsSync(AUTH_FILE)) {
    auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
  }

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext(auth ? { storageState: auth } : {});
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Verify login
  await page.goto('https://wenku.baidu.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(5000);

  const body = await page.evaluate(() => document.body.textContent || '');
  const hasUser = body.includes('我的文库') || body.includes('会员') || body.includes('已登录') || !body.includes('登录/注册');

  if (!hasUser) {
    console.log('Not logged in. Browser open — please login now. Waiting 2 mins...');
    for (let i = 0; i < 120; i++) {
      await sleep(1000);
      try {
        const b2 = await page.evaluate(() => document.body.textContent || '');
        if (b2.includes('我的文库') || b2.includes('会员')) break;
      } catch {}
      if (i % 20 === 0 && i > 0) process.stdout.write('.');
    }
    await ctx.storageState({ path: AUTH_FILE });
    console.log('\nAuth saved!');
  }
  console.log('Proceeding to upload...\n');

  // Upload each file
  let ok = 0;
  for (const f of reports) {
    const fp = path.join(REPORTS_DIR, f);
    const name = f.replace('.doc', '').replace(/_\d{4}-\d{2}-\d{2}/, '').replace(/_/g, ' ');

    console.log(name);
    try {
      await page.goto('https://wenku.baidu.com/upload', { waitUntil: 'domcontentloaded', timeout: 15000 });
      await sleep(5000);

      // Try file input
      const fi = page.locator('input[type="file"]').first();
      if (await fi.count() > 0) {
        await fi.setInputFiles(fp);
        console.log('  file set');
        await sleep(5000);
      } else {
        console.log('  no file input');
        continue;
      }

      // Title
      const ti = page.locator('input[placeholder*="标题"]').first();
      if (await ti.count() > 0) { await ti.fill(name.slice(0, 30)); }

      // Submit
      await sleep(2000);
      const sb = page.locator('button, span').filter({ hasText: /^发布$|^提交$|^上传$/ }).first();
      if (await sb.count() > 0) { await sb.click(); console.log('  sent'); ok++; }
      await sleep(3000);
    } catch(e) { console.log('  err: ' + e.message); }
    await sleep(2000);
  }

  console.log('\n' + ok + '/' + reports.length + ' done');
  await browser.close();
})();
