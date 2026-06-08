const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUR_SKILLS = [
  '网站', '前端', 'React', 'Vue', 'Vite', 'HTML', 'CSS',
  '爬虫', '抓取', '自动化', '脚本', 'Node.js', 'Python',
  '小程序', '微信', 'Chrome扩展', '浏览器插件',
  '后端', 'API', '数据库', '部署', '上线',
];

async function scrapeV2EX(page) {
  console.log('🔍 V2EX 外包...');
  const projects = [];
  try {
    await page.goto('https://www.v2ex.com/go/outsourcing', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(3000);
    const items = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.topic-link, .item_title a, [class*="topic"]'))
        .map(el => ({ title: (el.textContent || '').trim(), href: el.href || '' }))
        .filter(t => t.title && t.href);
    });
    projects.push(...items.map(i => ({ ...i, platform: 'v2ex', url: i.href.startsWith('http') ? i.href : 'https://www.v2ex.com' + i.href })));
    console.log(`  V2EX: ${items.length} 个`);
  } catch(e) { console.log('  V2EX失败: ' + e.message); }
  return projects;
}

async function scrapeEleduck(page) {
  console.log('🔍 电鸭社区...');
  const projects = [];
  try {
    await page.goto('https://eleduck.com/categories/5', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(3000);
    const items = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a[href*="/posts/"], .topic-title a, [class*="title"] a'))
        .map(el => ({ title: (el.textContent || '').trim(), href: el.href || '' }))
        .filter(t => t.title.length > 5 && t.href);
    });
    projects.push(...items.map(i => ({ ...i, platform: 'eleduck', url: i.href.startsWith('http') ? i.href : 'https://eleduck.com' + i.href })));
    console.log(`  电鸭: ${items.length} 个`);
  } catch(e) { console.log('  电鸭失败: ' + e.message); }
  return projects;
}

async function scrapeZBJv2(page) {
  console.log('🔍 猪八戒...');
  const projects = [];
  try {
    // ZBJ has a public task listing with search
    await page.goto('https://task.zbj.com/?k=网站开发&r=2', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(5000);
    const items = await page.evaluate(() => {
      const results = [];
      // Try multiple selectors
      for (const el of document.querySelectorAll('a')) {
        const href = el.href || '';
        const text = (el.textContent || '').trim();
        if (href.includes('/task/') && text.length > 10) {
          results.push({ title: text.slice(0, 150), href });
        }
      }
      return results.slice(0, 30);
    });
    projects.push(...items.map(i => ({ ...i, platform: 'zbj', url: i.href })));
    console.log(`  猪八戒: ${items.length} 个`);
  } catch(e) { console.log('  猪八戒失败: ' + e.message); }
  return projects;
}

async function main() {
  const userDataDir = 'C:/Users/123456/AppData/Local/Google/Chrome/User Data';
  const context = await chromium.launchPersistentContext(
    path.join(userDataDir, 'Default'),
    { headless: false, channel: 'chrome', args: ['--disable-blink-features=AutomationControlled'] }
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  let all = [];

  // Scrape all platforms
  const v2ex = await scrapeV2EX(page);
  all = all.concat(v2ex);

  const eleduck = await scrapeEleduck(page);
  all = all.concat(eleduck);

  const zbj = await scrapeZBJv2(page);
  all = all.concat(zbj);

  // Match to skills
  const matched = all.map(p => {
    const skills = OUR_SKILLS.filter(s => p.title.toLowerCase().includes(s.toLowerCase()));
    return { ...p, matchedSkills: skills, score: skills.length };
  }).filter(p => p.score > 0).sort((a, b) => b.score - a.score);

  fs.writeFileSync('projects.json', JSON.stringify(matched, null, 2));

  console.log(`\n✅ 总计: ${all.length} 个项目, 匹配: ${matched.length} 个\n`);

  console.log('🏆 Top 10:');
  matched.slice(0, 10).forEach((p, i) => {
    console.log(`\n${i+1}. [${p.platform}] ${p.title.slice(0, 80)}`);
    console.log(`   技能: ${p.matchedSkills.join(', ')} | 匹配: ${'⭐'.repeat(Math.min(p.score, 5))}`);
    console.log(`   ${p.url}`);
  });

  await context.close();
}

main().catch(console.error);
