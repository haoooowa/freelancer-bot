const { chromium } = require('playwright');
const fs = require('fs');

// Our skillset for matching
const OUR_SKILLS = [
  '网站', '前端', 'React', 'Vue', 'Vite', 'HTML', 'CSS', 'JavaScript',
  '爬虫', '数据抓取', '自动化', '脚本', 'Node.js', 'Python',
  '小程序', '微信', 'Chrome扩展', '浏览器插件',
  '后端', 'API', '数据库', 'MySQL', 'MongoDB',
  '部署', '上线', '服务器', 'Netlify', 'Vercel',
];

const PROJECTS_FILE = 'projects.json';

async function scrapeProginn(page) {
  console.log('🔍 抓取程序员客栈...');
  const projects = [];
  try {
    await page.goto('https://www.proginn.com', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Look for project cards
    const cards = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a[href*="/project/"], .project-item, .task-item, [class*="project"]'))
        .map(el => {
          const text = (el.textContent || '').trim();
          const href = el.href || '';
          if (text.length > 20 && href) {
            return { title: text.slice(0, 120), url: href };
          }
          return null;
        })
        .filter(Boolean)
        .slice(0, 30);
    });
    projects.push(...cards);
    console.log(`  找到 ${cards.length} 个项目`);
  } catch(e) {
    console.log('  抓取失败: ' + e.message);
  }
  return projects;
}

async function scrapeZBJ(page) {
  console.log('🔍 抓取猪八戒...');
  const projects = [];
  try {
    // ZBJ task listing
    await page.goto('https://task.zbj.com/?k=网站开发&r=2', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    const cards = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a[href*="/task/"], .task-item, [class*="task-card"]'))
        .map(el => {
          const text = (el.textContent || '').trim();
          const href = el.href || '';
          if (text.length > 15 && href) {
            return { title: text.slice(0, 120), url: href, platform: 'zbj' };
          }
          return null;
        })
        .filter(Boolean)
        .slice(0, 30);
    });
    projects.push(...cards);
    console.log(`  找到 ${cards.length} 个项目`);
  } catch(e) {
    console.log('  抓取失败: ' + e.message);
  }
  return projects;
}

async function scrapeAll() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();

  let allProjects = [];

  // Scrape each platform
  const proginnProjects = await scrapeProginn(page);
  allProjects = allProjects.concat(proginnProjects.map(p => ({ ...p, platform: 'proginn' })));

  const zbjProjects = await scrapeZBJ(page);
  allProjects = allProjects.concat(zbjProjects.map(p => ({ ...p, platform: 'zbj' })));

  await browser.close();

  // Match projects to our skills
  const matched = allProjects.map(p => {
    const matchedSkills = OUR_SKILLS.filter(skill =>
      p.title.toLowerCase().includes(skill.toLowerCase())
    );
    return {
      ...p,
      matchedSkills,
      matchScore: matchedSkills.length,
      scrapedAt: new Date().toISOString(),
    };
  }).filter(p => p.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore);

  // Save results
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(matched, null, 2));
  console.log(`\n✅ 共抓取 ${allProjects.length} 个项目，匹配 ${matched.length} 个\n`);

  // Print top matches
  console.log('🏆 最佳匹配 (Top 10):');
  matched.slice(0, 10).forEach((p, i) => {
    console.log(`\n${i+1}. [${p.platform}] ${p.title.slice(0, 80)}`);
    console.log(`   匹配技能: ${p.matchedSkills.join(', ')}`);
    console.log(`   链接: ${p.url}`);
  });

  return matched;
}

scrapeAll().catch(console.error);
