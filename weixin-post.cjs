const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Verify login
  await page.goto('https://mp.weixin.qq.com/', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(4000);

  if (page.url().includes('scan') || page.url().includes('login')) {
    console.log('Not logged in');
    await ctx.close();
    return;
  }
  console.log('Logged in');

  // Post
  const title = '洗澡时灵感最多的科学解释';
  const body = '你肯定有过这种经历：白天想了半天没结果的问题，洗澡的时候突然冒出答案。这背后有扎实的科学依据。加州大学心理学家贝尔德2012年的实验发现，大脑切换到放松模式时，前额叶皮层对思维的管控减弱，原本被压抑的信息会自由组合产生新连接。洗澡刚好满足触发条件——环境单调的白噪音加上不需要动脑子的自动化动作。所以下次卡壳的时候，别死磕，去洗个澡试试。';

  await page.goto('https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit_v2&action=edit&isNew=1', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(5000);

  // Title
  const titleSelector = '#title';
  const titleEl = await page.locator(titleSelector);
  if (await titleEl.count() > 0) {
    await titleEl.click();
    await sleep(300);
    await page.keyboard.insertText(title);
    console.log('Title: done');
  }

  // Body via iframe
  const frames = page.frames();
  let found = false;
  for (const frame of frames) {
    try {
      const bodyEl = frame.locator('body');
      if (await bodyEl.count() > 0) {
        await bodyEl.click();
        await sleep(500);
        await page.keyboard.insertText(body);
        console.log('Body: ' + body.length + ' chars');
        found = true;
        break;
      }
    } catch(e) {}
  }
  if (!found) console.log('Body: iframe not found');

  await sleep(2000);

  // Publish
  const pubBtns = ['发布', '群发', '保存并群发', '保存'];
  for (const txt of pubBtns) {
    const btn = page.locator('button, span, a, div[class*="btn"]').filter({ hasText: txt }).first();
    if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
      await btn.click();
      console.log('Clicked: ' + txt);
      await sleep(3000);
      break;
    }
  }

  // Confirm if needed
  for (const txt of ['确定', '确认', '继续']) {
    const btn = page.locator('button, span, a').filter({ hasText: txt }).first();
    if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
      await btn.click();
      console.log('Confirmed: ' + txt);
      await sleep(3000);
      break;
    }
  }

  console.log('URL: ' + page.url());
  console.log('Done. Check https://mp.weixin.qq.com');
  await ctx.close();
})();
