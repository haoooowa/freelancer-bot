const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'auth.json';
const BID = 'Node.js全栈开发，可接这个Bug修复。\n\n2-3天交付，有多个上线项目可验证。\n\n作品：friendly-halva-d798c0.netlify.app\n报价私聊。';

async function main() {
  // Load saved auth if exists
  let storageState;
  if (fs.existsSync(AUTH_FILE)) {
    storageState = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
    console.log('Auth loaded');
  }

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext(storageState ? { storageState } : {});
  const page = await ctx.newPage();

  // If not logged in, save auth after manual login
  await page.goto('https://eleduck.com', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(4000);

  let loggedIn = await page.evaluate(() => {
    for (const a of document.querySelectorAll('a')) {
      if (a.href.includes('/users/') && a.textContent.trim().length > 2 && !a.textContent.includes('@')) return a.textContent.trim();
    }
    return null;
  });

  if (!loggedIn && !storageState) {
    console.log('Need login! Please log in...');
    // Wait for login
    for (let i = 0; i < 120; i++) {
      await page.waitForTimeout(1000);
      loggedIn = await page.evaluate(() => {
        for (const a of document.querySelectorAll('a')) {
          if (a.href.includes('/users/') && a.textContent.trim().length > 2) return true;
        }
        return false;
      });
      if (loggedIn) break;
    }
    // Save auth
    await ctx.storageState({ path: AUTH_FILE });
    console.log('Auth saved!');
  }

  if (!loggedIn) {
    console.log('Login failed. Try again.');
    await browser.close();
    return;
  }

  console.log('Logged in as: ' + loggedIn);

  // Go to project and post
  await page.goto('https://eleduck.com/posts/R3fYRk', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(4000);

  // Find textarea - try both direct selector and iframe
  const ta = page.locator('textarea').first();
  if (await ta.count() === 0) {
    console.log('No textarea found');
    await page.screenshot({ path: 'no-textarea.png', fullPage: true });
    await browser.close();
    return;
  }

  // Type
  await ta.click();
  await page.waitForTimeout(500);
  await ta.fill(BID);
  console.log('Typed');

  // Submit - try locator click
  const submitBtn = page.locator('button').filter({ hasText: '发布评论' });
  if (await submitBtn.count() > 0) {
    await submitBtn.first().click();
    console.log('Clicked submit via locator');
  } else {
    // Fallback: press Ctrl+Enter or Enter
    await ta.press('Control+Enter');
    console.log('Pressed Ctrl+Enter');
  }

  await page.waitForTimeout(4000);
  console.log('URL:', page.url());

  // Verify
  const bodyText = await page.evaluate(() => document.body.textContent);
  const posted = bodyText.includes('Node.js全栈开发') && !(await page.locator('textarea').first().inputValue()).includes('Node.js全栈开发');
  console.log('Posted:', posted ? 'YES' : 'Check manually');

  await page.screenshot({ path: 'post-result.png', fullPage: true });
  console.log('Done. Screenshot saved.');
  await browser.close();
}

main().catch(console.error);
