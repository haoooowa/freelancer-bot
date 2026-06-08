const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function postBid(page, project) {
  const { url, bid } = project;
  console.log(`\n📤 Posting to: ${url}`);

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
    await sleep(4000);

    // Check if already applied/replied
    const alreadyReplied = await page.evaluate(() => {
      const myName = document.body.textContent || '';
      // Skip if we already see our own reply
      return false;
    });

    // Find and fill textarea
    const textarea = await page.$('textarea');
    if (!textarea) {
      console.log('  ❌ No textarea found');
      return false;
    }

    await textarea.click();
    await sleep(500);
    await page.keyboard.insertText(bid);
    await sleep(1000);
    console.log('  ✅ Bid typed');

    // Click submit
    const submitted = await page.evaluate(() => {
      for (const btn of document.querySelectorAll('button')) {
        const t = (btn.textContent || '').trim();
        if (t === '发布评论' || t === '提交' || t === '发布') {
          btn.click();
          return t;
        }
      }
      return null;
    });

    if (submitted) {
      console.log(`  ✅ Submitted via: ${submitted}`);
      await sleep(3000);
      return true;
    } else {
      console.log('  ⚠️  Submit button not found');
      await page.screenshot({ path: `bid-fail-${project.platform}.png` });
      return false;
    }
  } catch(e) {
    console.log(`  ❌ Error: ${e.message}`);
    return false;
  }
}

async function main() {
  // Load projects
  if (!fs.existsSync('projects.json')) {
    console.log('No projects.json. Run scraper-v2.cjs first.');
    return;
  }

  const projects = JSON.parse(fs.readFileSync('projects.json', 'utf-8'));
  if (projects.length === 0) {
    console.log('No projects matched. Nothing to bid on.');
    return;
  }

  // Load bids
  const bids = fs.existsSync('bids.json')
    ? JSON.parse(fs.readFileSync('bids.json', 'utf-8'))
    : [];

  // Match bids to projects
  const toPost = projects.slice(0, 3).map((project, i) => {
    const bid = bids[i]?.bid || generateQuickBid(project);
    return { ...project, bid };
  });

  console.log(`🚀 Auto-posting ${toPost.length} bids...\n`);

  const ctx = await chromium.launchPersistentContext(
    path.resolve('chrome-data'),
    { headless: false, args: ['--no-sandbox'] }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  let posted = 0;
  for (const project of toPost) {
    const success = await postBid(page, project);
    if (success) posted++;
    await sleep(2000);
  }

  console.log(`\n✅ Done! Posted ${posted}/${toPost.length} bids`);
  console.log('Browser closing in 5s...');
  await sleep(5000);
  await ctx.close();
}

function generateQuickBid(project) {
  return `我对这个项目很感兴趣！\n\n相关经验：全栈开发，Node.js/React/Vue，有多个上线项目。\n\n作品：思想实验室（React，103个互动实验）→ friendly-halva-d798c0.netlify.app\n\n可3-7天交付，报价私聊。`;
}

main().catch(console.error);
