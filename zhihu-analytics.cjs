const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  console.log('打开知乎创作者中心...');
  await page.goto('https://www.zhihu.com/creator', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 5000));

  if (page.url().includes('login')) {
    console.log('需要登录。请在浏览器登录后重试。');
    await ctx.close();
    return;
  }

  // Get basic stats
  const stats = await page.evaluate(() => {
    const body = document.body.textContent || '';
    const matches = body.match(/创作分\s*(\d+)/);
    const viewsMatch = body.match(/阅读[量数]?\s*([\d,]+)/);
    const followersMatch = body.match(/关注者\s*([\d,]+)/);
    const likesMatch = body.match(/赞同\s*([\d,]+)/);
    return {
      score: matches ? matches[1] : '?',
      views: viewsMatch ? viewsMatch[1] : '?',
      followers: followersMatch ? followersMatch[1] : '?',
      likes: likesMatch ? likesMatch[1] : '?',
      bodyPreview: body.slice(0, 500),
    };
  });

  console.log('账号数据:');
  console.log('  创作分: ' + stats.score);
  console.log('  总阅读: ' + stats.views);
  console.log('  关注者: ' + stats.followers);
  console.log('  总赞同: ' + stats.likes);
  console.log('\n页面预览: ' + stats.bodyPreview.slice(0, 300));

  // Try to get per-answer data
  console.log('\n尝试获取回答列表...');
  await page.goto('https://www.zhihu.com/creator/manage/answers', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 6000));

  const answers = await page.evaluate(() => {
    const body = document.body.textContent || '';
    // Parse answer data - look for patterns
    const lines = body.split(/\n/).filter(l => l.match(/[\d,]+.*[阅赞评]/) || l.match(/[赞同收藏]/));
    return lines.slice(0, 30);
  });

  if (answers.length > 0) {
    console.log('回答数据行:');
    answers.forEach(l => console.log('  ' + l.trim().slice(0, 100)));
  } else {
    console.log('未提取到回答数据。请打开 https://www.zhihu.com/creator/manage/answers 手动查看。');
  }

  await ctx.close();
})();
