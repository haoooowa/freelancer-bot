const { chromium } = require('playwright');
const path = require('path');

const BIO = `全栈开发者，专注 React / Vue / Node.js。

🏆 近期作品：
• 思想实验室：哲学互动网站，103个实验，React+Vite构建
  → friendly-halva-d798c0.netlify.app
• 知乎自动化发布系统（Playwright浏览器自动化）
• 桌面文件智能整理工具

⚡ 核心能力：
前端：React、Vue、Vite、响应式设计
后端：Node.js、Python、API开发
自动化：Playwright、爬虫、脚本
部署：Netlify、Vercel、服务器运维

📬 欢迎联系，3-7天内交付，一个月免费维护。`;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const userDataDir = 'C:/Users/123456/AppData/Local/Google/Chrome/User Data';
  const context = await chromium.launchPersistentContext(
    path.join(userDataDir, 'Default'),
    { headless: false, channel: 'chrome', args: ['--disable-blink-features=AutomationControlled'] }
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Go directly to profile edit page
  console.log('Opening profile edit page...');
  await page.goto('https://eleduck.com/profile/info', { waitUntil: 'networkidle', timeout: 20000 });
  await sleep(4000);

  // Screenshot to see the page
  await page.screenshot({ path: 'profile-edit.png' });

  // Log all form elements
  const formEls = await page.evaluate(() => {
    return {
      inputs: Array.from(document.querySelectorAll('input:not([type="hidden"])')).map(el => ({
        name: el.name || el.placeholder || '',
        type: el.type,
        visible: el.getBoundingClientRect().width > 0,
      })).filter(f => f.visible),
      textareas: Array.from(document.querySelectorAll('textarea')).map(el => ({
        name: el.name || el.placeholder || el.id || '',
        visible: el.getBoundingClientRect().width > 0,
      })).filter(f => f.visible),
    };
  });
  console.log('Inputs:', JSON.stringify(formEls.inputs, null, 2));
  console.log('Textareas:', JSON.stringify(formEls.textareas, null, 2));

  // Fill bio in first textarea
  if (formEls.textareas.length > 0) {
    console.log('\nFilling bio...');
    const ta = await page.$('textarea');
    if (ta) {
      await ta.click();
      await sleep(500);
      await page.keyboard.insertText(BIO);
      console.log('Bio filled!');
    }
  }

  // Fill any visible text inputs
  const inputs = await page.$$('input[type="text"]:not([readonly])');
  for (const inp of inputs) {
    try {
      const isVisible = await inp.isVisible();
      if (isVisible) {
        await inp.click();
        await sleep(200);
        // Type something appropriate based on placeholder
        const placeholder = await inp.getAttribute('placeholder');
        console.log(`  Input [${placeholder}]: visible`);
      }
    } catch {}
  }

  await page.screenshot({ path: 'profile-filled.png' });
  console.log('\n✅ Profile filled! Check and save in the browser.');
  console.log('Press Ctrl+C when done.');
  await new Promise(() => {});
}

main().catch(console.error);
