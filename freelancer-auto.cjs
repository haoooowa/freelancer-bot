const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'freelancer-auth.json';
const OUR_SKILLS = [
  'React','Vue','Vite','Node.js','Python','Playwright','scraping','automation',
  'website','frontend','backend','API','bug','fix','JavaScript','bot','script',
  'Chrome','extension','mini program','小程序','WeChat','responsive','CSS','HTML'
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function scrapeProjects(page) {
  console.log('🔍 Scraping Freelancer...');
  const queries = ['website%20development', 'react%20developer', 'node.js%20developer', 'automation%20script', 'bug%20fix'];
  let all = [];

  for (const q of queries) {
    try {
      await page.goto('https://www.freelancer.com/search/projects/?q=' + q, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await sleep(3000);
      const projects = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a[href*=\"/projects/\"]'))
          .map(a => {
            const text = (a.textContent||'').replace(/\s+/g,' ').trim();
            const href = (a.href||'').split('?')[0];
            return { title: text.slice(0,200), url: href };
          })
          .filter(p => p.title.length > 20 && p.url.includes('/projects/'));
      });
      all = all.concat(projects);
      console.log('   ' + decodeURIComponent(q) + ': ' + projects.length);
    } catch(e) { console.log('   ❌ ' + e.message); }
  }

  const seen = new Set();
  all = all.filter(p => { if (seen.has(p.url)) return false; seen.add(p.url); return true; });

  const matched = all.map(p => {
    const skills = OUR_SKILLS.filter(s => p.title.toLowerCase().includes(s.toLowerCase()));
    return { ...p, matchedSkills: skills, score: skills.length };
  }).filter(p => p.score > 0).sort((a, b) => b.score - a.score);

  console.log(`   Total: ${all.length}, Matched: ${matched.length}\n`);
  return matched;
}

function bidText(project) {
  const skills = project.matchedSkills.slice(0, 5).join(', ');
  return `Hello! I'm very interested in this project.

My skills match your requirements: ${skills}

Recent work:
• Philosophy Lab: Interactive React website with 100+ experiments → friendly-halva-d798c0.netlify.app
• Browser automation systems (Playwright/Puppeteer)
• Multiple full-stack web applications

I can deliver within the timeline you need. Let's discuss the details!

Best regards`;
}

async function postBid(page, project) {
  console.log(`📤 ${project.title.slice(0, 60)}...`);
  try {
    await page.goto(project.url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(4000);

    // Look for bid button - try specific Freelancer selectors
    const bidSelectors = [
      'fl-bid-button button',
      'button:has-text("Bid on this project")',
      'button:has-text("Bid on this")',
      'a:has-text("Bid on this project")',
      '[data-testid="bid-button"]',
      '.BidButton button',
    ];
    let bidClicked = false;
    for (const sel of bidSelectors) {
      const btn = page.locator(sel).first();
      if (await btn.count() > 0 && await btn.isVisible().catch(() => false)) {
        await btn.click();
        bidClicked = true;
        console.log('   Clicked: ' + sel);
        break;
      }
    }
    if (!bidClicked) {
      // Try finding by exact text
      const exactBtn = page.getByRole('button', { name: /Bid on this project/i });
      if (await exactBtn.count() > 0) {
        await exactBtn.click();
        bidClicked = true;
        console.log('   Clicked via role');
      }
    }
    if (!bidClicked) {
      console.log('   ⚠️ No bid button visible - may need to login or complete profile');
    }
    await sleep(3000);

    // Look for bid amount input
    const amountInput = page.locator('input[type="number"]').first();
    if (await amountInput.count() > 0) {
      const price = Math.max(50, project.score * 30 + 20);
      await amountInput.fill(String(price));
      console.log('   Bid: $' + price);
    }

    // Look for proposal textarea
    const ta = page.locator('textarea').first();
    if (await ta.count() > 0) {
      await ta.click();
      await sleep(500);
      await ta.fill(bidText(project));
      console.log('   Proposal typed');
    }

    // Find submit button
    const submit = page.locator('button').filter({ hasText: /Bid|Submit|Place|Send|Proposal/ }).first();
    if (await submit.count() > 0) {
      await submit.click();
      console.log('   ✅ Bid placed!');
    } else {
      console.log('   ⚠️ Submit button not found');
    }
    await sleep(3000);
    return true;
  } catch(e) { console.log(`   ❌ ${e.message}`); return false; }
}

async function main() {
  if (!fs.existsSync(AUTH_FILE)) {
    console.log('❌ No auth. Run login first.');
    return;
  }
  const auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));

  console.log('╔══════════════════════════════╗');
  console.log('║  🤖 Freelancer Auto-Bidder  ║');
  console.log('╚══════════════════════════════╝\n');

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext({ storageState: auth });
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Scrape
  const projects = await scrapeProjects(page);
  if (projects.length === 0) { console.log('No matches.'); await browser.close(); return; }

  // Show top matches
  console.log('🏆 Top matches:');
  projects.slice(0, 8).forEach((p, i) => {
    console.log(`${i+1}. [${p.score}⭐] ${p.title.slice(0, 70)}`);
  });

  // Bid on top N
  const toBid = projects.slice(0, 5).map(p => ({ ...p, bid: bidText(p) }));
  fs.writeFileSync('freelancer-bids.json', JSON.stringify(toBid, null, 2));

  console.log('\n📤 Placing bids...');
  let posted = 0;
  for (const p of toBid) {
    if (await postBid(page, p)) posted++;
    await sleep(2000);
  }

  console.log(`\n✅ ${posted}/${toBid.length} bids placed`);
  await sleep(2000);
  await browser.close();
}

main().catch(console.error);
