const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'auth.json';
const OUR_SKILLS = [
  '网站','前端','React','Vue','Vite','HTML','CSS','JavaScript',
  '爬虫','抓取','自动化','脚本','Node.js','Python',
  '小程序','微信','后端','API','数据库','部署','上线',
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function scrape(page, url, platform) {
  console.log(`🔍 ${platform}...`);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await sleep(4000);
    const items = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a'))
        .map(a => ({ title: (a.textContent||'').trim().slice(0,150), href: a.href }))
        .filter(x => x.title.length > 10 && x.href.includes('posts'));
    });
    console.log(`   ${items.length} posts`);
    return items.map(p => ({ ...p, platform, url: p.href }));
  } catch(e) { console.log(`   ❌ ${e.message}`); return []; }
}

function match(projects) {
  return projects.map(p => {
    const skills = OUR_SKILLS.filter(s => p.title.toLowerCase().includes(s.toLowerCase()));
    return { ...p, matchedSkills: skills, score: skills.length };
  }).filter(p => p.score > 0).sort((a, b) => b.score - a.score);
}

function bidText(p) {
  const skills = p.matchedSkills.slice(0, 4).join('/');
  return `对这个项目很感兴趣。\n\n技术栈：${skills}，有多个上线项目。\n\n🏆 作品：\n• 思想实验室：React+Vite，103个互动实验 → friendly-halva-d798c0.netlify.app\n• 浏览器自动化系统（Playwright）\n\n2-5天交付，报价私聊。`;
}

async function postBid(page, p) {
  console.log(`📤 ${p.title.slice(0, 50)}...`);
  try {
    await page.goto(p.url, { waitUntil: 'networkidle', timeout: 15000 });
    await sleep(4000);

    const ta = page.locator('textarea').first();
    if (await ta.count() === 0) { console.log('  ⊘ no textarea'); return false; }

    await ta.click();
    await sleep(500);
    await ta.fill(p.bid);
    console.log('  typed');
    await sleep(1000);

    // Submit
    const btn = page.locator('button').filter({ hasText: '发布评论' });
    if (await btn.count() > 0) {
      await btn.first().click();
      console.log('  ✅ sent');
    } else {
      await ta.press('Control+Enter');
      console.log('  ⌨ sent (Ctrl+Enter)');
    }
    await sleep(2500);
    return true;
  } catch(e) { console.log(`  ❌ ${e.message}`); return false; }
}

async function main() {
  console.log('╔══════════════════════════════╗');
  console.log('║  🤖 全自动接单 v4 (stable)  ║');
  console.log('╚══════════════════════════════╝\n');

  let storageState;
  if (fs.existsSync(AUTH_FILE)) {
    storageState = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
  }

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext(storageState ? { storageState } : {});
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Check login
  await page.goto('https://eleduck.com', { waitUntil: 'networkidle', timeout: 15000 });
  await sleep(4000);
  let loggedIn = await page.evaluate(() => {
    for (const a of document.querySelectorAll('a')) {
      if (a.href.includes('/users/') && a.textContent.trim().length > 2 && !a.textContent.includes('@')) return a.textContent.trim();
    }
    return null;
  });

  if (!loggedIn) {
    console.log('⏳ Please login in the browser...');
    for (let i = 0; i < 120 && !loggedIn; i++) {
      await sleep(1000);
      loggedIn = await page.evaluate(() => {
        for (const a of document.querySelectorAll('a')) if (a.href.includes('/users/') && a.textContent.trim().length > 2) return true;
        return false;
      });
    }
    if (loggedIn) {
      await ctx.storageState({ path: AUTH_FILE });
      console.log('✅ Auth saved\n');
    } else {
      console.log('❌ Login failed'); await browser.close(); return;
    }
  } else {
    console.log(`✅ Logged in as: ${loggedIn}\n`);
  }

  // Scrape
  console.log('📡 Scraping...');
  let all = [];
  all = all.concat(await scrape(page, 'https://eleduck.com/categories/5', 'eleduck'));

  // Match
  const matched = match(all);
  fs.writeFileSync('projects.json', JSON.stringify(matched, null, 2));
  console.log(`\n🎯 Matched ${matched.length}/${all.length}\n`);

  if (matched.length === 0) { console.log('No matches.'); await browser.close(); return; }

  // Generate bids
  const toPost = matched.slice(0, 5).map(p => ({ ...p, bid: bidText(p) }));
  fs.writeFileSync('bids.json', JSON.stringify(toPost, null, 2));

  // Save posted tracking
  const posted = [];
  for (const p of toPost) {
    if (await postBid(page, p)) posted.push(p);
    await sleep(2000);
  }

  const existing = fs.existsSync('posted.json') ? JSON.parse(fs.readFileSync('posted.json','utf-8')) : [];
  const merged = [...posted.map(p => ({ title:p.title, url:p.url, time:new Date().toISOString() })), ...existing].slice(0,50);
  fs.writeFileSync('posted.json', JSON.stringify(merged, null, 2));

  console.log(`\n✅ ${posted.length}/${toPost.length} posted`);
  await sleep(2000);
  await browser.close();
}

main().catch(console.error);
