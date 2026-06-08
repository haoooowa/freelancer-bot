const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'fanqie-auth-v2.json';
const BOOK_ID = '7646133700886793278';
const CHAPTERS = [
  { file: 'C:/Users/123456/Desktop/重生之商业帝国-第1章.txt', title: '第一章 重新来过' },
  { file: 'C:/Users/123456/Desktop/重生之商业帝国-第2章.txt', title: '第二章 六千块' },
];

function sleep(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }

async function postChapter(page, chapterFile, chapterTitle) {
  var text = fs.readFileSync(chapterFile, 'utf-8');
  console.log('Posting: ' + chapterTitle + ' (' + text.length + ' chars)');

  // Open new chapter editor
  await page.goto('https://fanqienovel.com/main/writer/' + BOOK_ID + '/publish/?enter_from=newchapter_0', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(6000);

  // Fill title
  var titleEl = page.locator('[placeholder="请输入标题"]').first();
  if (await titleEl.count() > 0) {
    await titleEl.click();
    await sleep(300);
    await titleEl.fill(chapterTitle);
  } else {
    console.log('  Title input not found');
  }

  // Fill content - click in edit area then paste
  await page.mouse.click(300, 300);
  await sleep(500);

  var editor = page.locator('[contenteditable="true"]').first();
  if (await editor.count() > 0) {
    await editor.click();
    await sleep(500);
    await page.keyboard.insertText(text);
  }

  await sleep(3000);

  // Save draft
  var draft = page.locator('button').filter({ hasText: '存草稿' }).first();
  if (await draft.count() > 0) {
    await draft.click();
    console.log('  Draft saved');
    await sleep(2000);
  }

  // Check word count
  var wc = await page.evaluate(function() {
    var m = (document.body.textContent || '').match(/字数(\d+)/);
    return m ? parseInt(m[1]) : 0;
  });
  console.log('  Words: ' + wc);

  if (wc > 0) {
    // Click 下一步 multiple times to get through wizard
    for (var step = 0; step < 3; step++) {
      var next = page.locator('button').filter({ hasText: '下一步' }).first();
      if (await next.count() > 0 && await next.isVisible().catch(function() { return false; })) {
        await next.click();
        console.log('  Step ' + (step+1) + ' done');
        await sleep(3000);
      } else {
        break;
      }
    }

    // Try to find publish button
    var pub = page.locator('button').filter({ hasText: /^(发布|发布章节|提交审核)$/ }).first();
    if (await pub.count() > 0 && await pub.isVisible().catch(function() { return false; })) {
      await pub.click();
      console.log('  Published!');
      await sleep(3000);
      return true;
    }
  }

  console.log('  Saved as draft. Check manually.');
  return false;
}

async function main() {
  if (!fs.existsSync(AUTH_FILE)) { console.log('No auth'); return; }
  var auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));

  for (var i = 0; i < CHAPTERS.length; i++) {
    if (!fs.existsSync(CHAPTERS[i].file)) {
      console.log('Missing: ' + CHAPTERS[i].file);
      continue;
    }
  }

  var browser = await chromium.launch({ headless: false });
  var ctx = await browser.newContext();
  await ctx.addCookies(auth.cookies || []);
  var page = await ctx.newPage({ viewport: { width: 1280, height: 900 } });

  // Login check
  await page.goto('https://fanqienovel.com/main/writer/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(5000);

  if (page.url().includes('login')) {
    console.log('Auth expired. Please re-login.');
    // Wait for login
    for (var i = 0; i < 180 && page.url().includes('login'); i++) {
      await sleep(1000);
    }
    if (page.url().includes('login')) { console.log('Login failed'); await browser.close(); return; }
    var cookies = await ctx.cookies();
    fs.writeFileSync(AUTH_FILE, JSON.stringify({ cookies }));
    console.log('Auth refreshed');
  }

  console.log('Posting ' + CHAPTERS.length + ' chapters...\n');

  var ok = 0;
  for (var i = 0; i < CHAPTERS.length; i++) {
    var result = await postChapter(page, CHAPTERS[i].file, CHAPTERS[i].title);
    if (result) ok++;
    await sleep(3000);
  }

  console.log('\nDone: ' + ok + '/' + CHAPTERS.length + ' posted');
  await page.screenshot({ path: 'fanqie-done.png', fullPage: true });
  await browser.close();
}

main().catch(function(e) { console.error(e.message); process.exit(1); });
