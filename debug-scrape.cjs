const { chromium } = require('playwright');
const path = require('path');

async function debug() {
  const userDataDir = 'C:/Users/123456/AppData/Local/Google/Chrome/User Data';
  const context = await chromium.launchPersistentContext(
    path.join(userDataDir, 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await context.newPage();

  // Test 程序员客栈 project listings
  console.log('Opening 程序员客栈...');
  await page.goto('https://www.proginn.com', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);

  // Log page structure
  const structure = await page.evaluate(() => {
    // Find all links and their text
    const links = Array.from(document.querySelectorAll('a')).map(a => ({
      href: a.href?.slice(0, 80) || '',
      text: (a.textContent || '').trim().slice(0, 80),
      className: (a.className || '').slice(0, 40),
    })).filter(l => l.text.length > 0);
    return links.slice(0, 30);
  });
  console.log('Page links:');
  structure.forEach((l, i) => console.log(`  ${i}. [${l.className}] ${l.text} => ${l.href}`));

  // Also try the search/project listing URL
  console.log('\nTrying project listing...');
  await page.goto('https://www.proginn.com/projects', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(3000);

  const projLinks = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('a[href*="project"], a[href*="task"], .card a, [class*="item"] a'))
      .map(a => ({ text: (a.textContent||'').trim().slice(0, 60), href: a.href?.slice(0, 80) }))
      .filter(l => l.text.length > 5)
      .slice(0, 20);
  });
  console.log('Project links:', JSON.stringify(projLinks, null, 2));

  // Screenshot
  await page.screenshot({ path: 'debug-screen.png' });
  console.log('\nScreenshot saved to debug-screen.png');

  console.log('\nBrowser stays open - inspect the page and press Ctrl+C when done.');
  await new Promise(() => {});
}

debug().catch(console.error);
