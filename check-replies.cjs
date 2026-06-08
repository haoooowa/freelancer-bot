const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const TRACK_FILE = 'posted.json';

async function main() {
  // Load projects we posted to
  let posted = [];
  if (fs.existsSync(TRACK_FILE)) {
    posted = JSON.parse(fs.readFileSync(TRACK_FILE, 'utf-8'));
  } else if (fs.existsSync('bids.json')) {
    posted = JSON.parse(fs.readFileSync('bids.json', 'utf-8'));
  }

  if (posted.length === 0) {
    console.log('No tracked posts. Run auto-all.cjs first.');
    return;
  }

  const userDataDir = 'C:/Users/123456/AppData/Local/Google/Chrome/User Data';
  const ctx = await chromium.launchPersistentContext(
    path.join(userDataDir, 'Default'),
    { headless: false, channel: 'chrome', args: ['--disable-blink-features=AutomationControlled'] }
  );
  const page = await ctx.newPage();

  console.log(`📬 检查 ${posted.length} 个已投项目的回复...\n`);

  for (let i = 0; i < posted.length; i++) {
    const p = posted[i];
    const title = (typeof p === 'string') ? p : (p.title || p.projectTitle || p.url);
    const url = (typeof p === 'string') ? p : (p.url || '');

    if (!url) continue;

    console.log(`${i + 1}. ${title.slice(0, 60)}`);
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
      await sleep(3000);

      // Count comments/replies
      const stats = await page.evaluate(() => {
        let comments = 0;
        // Look for comment counts
        for (const el of document.querySelectorAll('[class*="comment"], [class*="reply"], [class*="count"]')) {
          const num = parseInt(el.textContent);
          if (!isNaN(num) && num > 0) comments = Math.max(comments, num);
        }
        // Count actual reply blocks
        const replyBlocks = document.querySelectorAll('[class*="comment-item"], [class*="reply-item"], .comment, .reply');
        return {
          commentText: replyBlocks.length > 0 ? `${replyBlocks.length} replies found` : 'check manually',
          pageTitle: document.title.slice(0, 60),
        };
      });
      console.log(`   → ${stats.commentText}`);
    } catch (e) {
      console.log(`   → Error: ${e.message}`);
    }
    await sleep(1500);
  }

  // Save tracking
  fs.writeFileSync(TRACK_FILE, JSON.stringify(posted, null, 2));

  console.log(`\n✅ 检查完毕。`);
  console.log(`💡 提示：打开浏览器访问 https://eleduck.com 查看消息/通知更直观。`);
  console.log(`   也可以用 node check-replies.cjs 随时复查。`);

  await sleep(3000);
  await ctx.close();
}

main().catch(console.error);
