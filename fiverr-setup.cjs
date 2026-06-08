const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE_FIVERR = 'fiverr-auth.json';

const GIGS = [
  {
    title: 'I will build a responsive React website for your business',
    category: 'Programming & Tech / Web Development',
    description: `Need a modern, fast, responsive website? I'll build it with React + Vite.

✅ What you get:
• Fully responsive React website
• Modern design (Dark Academia / clean / custom)
• Fast loading (Vite optimized)
• Mobile-friendly
• SEO optimized
• Deployed to Netlify/Vercel (free hosting)

📦 Portfolio:
• 思想实验室 - Interactive site with 100+ thought experiments → friendly-halva-d798c0.netlify.app
• Automation systems for social media platforms

⏱ Delivery: 3-5 days
💰 Price depends on complexity - message me first for a custom quote!`,
    price: 80,
    tags: ['react', 'website', 'frontend', 'responsive', 'vite'],
  },
  {
    title: 'I will create a browser automation script with Python or Node.js',
    category: 'Programming & Tech / Automation',
    description: `Need to automate repetitive tasks? I'll write a custom browser automation script for you.

✅ What I can automate:
• Web scraping / data extraction
• Form filling & submission
• Social media posting (Zhihu, Twitter, etc.)
• Website monitoring & alerts
• Any repetitive browser task

🛠 Tech: Playwright / Puppeteer / Selenium (Python or Node.js)

📦 Recent work:
• Automated Zhihu article posting system
• Freelancing project auto-bidding system
• Website monitoring bots

⏱ Delivery: 1-3 days
💰 Message me with your requirements for a quote!`,
    price: 60,
    tags: ['automation', 'playwright', 'scraping', 'python', 'node.js', 'bot'],
  },
  {
    title: 'I will fix your Node.js or React bugs quickly',
    category: 'Programming & Tech / Bug Fixes',
    description: `Got bugs? I'll squash them fast.

✅ I can fix:
• React component issues
• Node.js backend bugs
• API integration problems
• CSS/layout issues
• Performance problems
• Any JavaScript/TypeScript bug

⏱ Typical turnaround: 24-48 hours
💰 Price depends on complexity

Send me the bug details and I'll give you a fixed price!`,
    price: 40,
    tags: ['bug-fix', 'node.js', 'react', 'javascript', 'debugging'],
  },
  {
    title: 'I will build a WeChat mini program for your business',
    category: 'Programming & Tech / Mobile Apps',
    description: `Need a WeChat mini program? I'll build it for you.

✅ Features I can implement:
• User authentication (WeChat login)
• E-commerce functionality
• Booking/reservation systems
• Data dashboards
• Payment integration

📦 Past work: O2O home service mini program with real orders

⏱ Delivery: 1-2 weeks
💰 Message me for a custom quote!`,
    price: 150,
    tags: ['wechat', 'mini-program', '小程序', 'mobile', 'e-commerce'],
  },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  let storageState;
  if (fs.existsSync(AUTH_FILE_FIVERR)) {
    storageState = JSON.parse(fs.readFileSync(AUTH_FILE_FIVERR, 'utf-8'));
  }

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext(storageState ? { storageState } : {});
  const page = await ctx.newPage();

  // Check login
  await page.goto('https://www.fiverr.com', { waitUntil: 'networkidle', timeout: 20000 });
  await sleep(4000);

  let loggedIn = await page.evaluate(() => {
    const userMenu = document.querySelector('[data-testid="user-menu"], [class*="user-menu"], [class*="profile"]');
    return !!userMenu;
  });

  if (!loggedIn) {
    console.log('🔐 Please log in to Fiverr...');
    // Click sign in
    try { await page.click('text=Sign In, text=Join'); } catch {}
    await page.goto('https://www.fiverr.com/login', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});

    console.log('Waiting for login (120s)...');
    for (let i = 0; i < 120; i++) {
      await sleep(1000);
      loggedIn = await page.evaluate(() => {
        const userMenu = document.querySelector('[data-testid="user-menu"], [class*="user-menu"]');
        return !!userMenu;
      });
      if (loggedIn) break;
      if (i % 10 === 0 && i > 0) process.stdout.write('.');
    }
    console.log('');

    if (loggedIn) {
      await ctx.storageState({ path: AUTH_FILE_FIVERR });
      console.log('✅ Auth saved');
    }
  }

  if (!loggedIn) {
    console.log('❌ Login failed');
    await browser.close();
    return;
  }

  console.log('✅ Logged in\n');

  // Go to seller dashboard to create gigs
  console.log('📋 Go to create gigs:');
  console.log('   1. Visit: https://www.fiverr.com/sellers/selling/edit\n');
  console.log('   2. Click "Create a New Gig"\n');

  console.log('Here are 4 gigs ready to copy-paste:\n');
  console.log('='.repeat(60));

  GIGS.forEach((gig, i) => {
    console.log(`\n🎯 GIG #${i+1}: ${gig.title}`);
    console.log(`   Price: Starting at $${gig.price}`);
    console.log(`   Tags: ${gig.tags.join(', ')}`);
    console.log(`\n${gig.description}`);
    console.log('\n' + '-'.repeat(40));
  });

  // Save gigs to file for reference
  fs.writeFileSync('fiverr-gigs.json', JSON.stringify(GIGS, null, 2));
  console.log('\n✅ All gigs saved to fiverr-gigs.json');
  console.log('📌 Browser open - you can start creating gigs manually,');
  console.log('   or tell me to automate it.');

  await new Promise(() => {});
}

main().catch(console.error);
