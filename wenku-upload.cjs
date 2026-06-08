// 百度文库全自动批量上传
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const REPORTS_DIR = path.join(__dirname, 'wenku-output');
const TITLES = {
  '上证指数近10日分析': '上证指数近10个交易日行情分析',
  '深证成指近10日分析': '深证成指近10个交易日行情分析',
  '贵州茅台_近10日行情': '贵州茅台近10个交易日行情分析',
  '五粮液_近10日行情': '五粮液近10个交易日行情分析',
  '平安银行_近10日行情': '平安银行近10个交易日行情分析',
  '招商银行_近10日行情': '招商银行近10个交易日行情分析',
  '均线策略信号': 'A股5日20日均线交叉策略信号日报',
  '投资日历与事件提醒': '投资日历与重要事件提醒',
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  const reports = fs.readdirSync(REPORTS_DIR).filter(f => f.endsWith('.doc'));
  if (reports.length === 0) { console.log('无报表。先运行 node wenku-batch.cjs'); return; }

  console.log('找到 ' + reports.length + ' 份报表\n');

  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Step 1: Login check
  console.log('检查百度文库登录...');
  await page.goto('https://wenku.baidu.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(5000);

  // Simple login check
  // Check if actual login button exists (not just nav links)
  let loggedIn = false;
  try {
    loggedIn = await page.evaluate(() => {
      const btns = document.querySelectorAll('a, button, span');
      for (const b of btns) {
        const t = (b.textContent || '').trim();
        // Look for login BUTTON specifically (nav links with 登录 don't count)
        if ((t === '登录' || t === '登录/注册') && b.tagName === 'BUTTON') return false;
      }
      // Check for user menu/avatar
      const userEl = document.querySelector('[class*=\"user\"], [class*=\"avatar\"], [class*=\"vip\"]');
      if (userEl) return true;
      // No login button found - probably logged in
      return true;
    });
  } catch(e) {}

  if (!loggedIn) {
    console.log('⚠️ 可能未登录，但继续尝试上传...\n');
  } else {
    console.log('✅ 登录态正常，开始上传...\n');
  }

  // Step 2: Upload each report
  let uploaded = 0;
  for (const reportFile of reports) {
    const filePath = path.join(REPORTS_DIR, reportFile);
    const baseName = reportFile.replace('.doc', '').replace(/_\d{4}-\d{2}-\d{2}/, '');
    const title = TITLES[baseName] || baseName.replace(/_/g, ' ');

    console.log('上传: ' + title);

    try {
      // Go to upload page
      await page.goto('https://wenku.baidu.com/upload', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await sleep(5000);

      // Find file input and upload
      const fileInput = await page.locator('input[type="file"]').first();
      if (await fileInput.count() > 0) {
        await fileInput.setInputFiles(filePath);
        console.log('  文件已选择');
        await sleep(5000);
      } else {
        // Try clicking upload button to show file dialog
        const uploadBtn = page.locator('button, span, div').filter({ hasText: /上传|选择文件|点击上传/ }).first();
        if (await uploadBtn.count() > 0) { await uploadBtn.click(); await sleep(3000); }

        const fileInput2 = await page.locator('input[type="file"]').first();
        if (await fileInput2.count() > 0) {
          await fileInput2.setInputFiles(filePath);
          await sleep(5000);
        } else {
          console.log('  未找到上传入口，跳过');
          continue;
        }
      }

      // Wait for upload to complete
      await sleep(5000);

      // Fill title if possible
      const titleInputs = await page.locator('input[placeholder*="标题"], input[name*="title"]');
      if (await titleInputs.count() > 0) {
        await titleInputs.first().fill(title.slice(0, 30));
        console.log('  标题: ' + title.slice(0, 30));
      }

      // Set price to free
      const priceEls = await page.locator('input[type="radio"], label, span').filter({ hasText: /免费|0元|0\\.00/ });
      if (await priceEls.count() > 0) {
        await priceEls.first().click();
        console.log('  价格: 免费');
      }

      await sleep(2000);

      // Submit
      const submitBtn = page.locator('button, span, a').filter({ hasText: /^(发布|提交|确认发布|上传完成)$/ });
      if (await submitBtn.count() > 0) {
        await submitBtn.first().click();
        console.log('  ✅ 已提交');
        uploaded++;
      } else {
        console.log('  ⚠️ 未找到发布按钮，请手动发布');
      }

      await sleep(3000);

    } catch(e) {
      console.log('  ❌ ' + e.message);
    }
    await sleep(2000);
  }

  console.log('\n' + uploaded + '/' + reports.length + ' uploaded');
  await sleep(3000);
  await ctx.close();
})();
