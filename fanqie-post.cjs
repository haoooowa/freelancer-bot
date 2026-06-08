const { chromium } = require('playwright');
const fs = require('fs');

const AUTH_FILE = 'fanqie-auth-v2.json';
const CHAPTER_FILE = 'C:/Users/123456/Desktop/小说-重生之商业帝国-第1章.txt';

function sleep(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }

async function main() {
  if (!fs.existsSync(AUTH_FILE)) { console.log('No auth. Run fanqie-auto.cjs first.'); return; }
  if (!fs.existsSync(CHAPTER_FILE)) { console.log('No chapter file at ' + CHAPTER_FILE); return; }

  var chapterText = fs.readFileSync(CHAPTER_FILE, 'utf-8');
  console.log('Chapter loaded: ' + chapterText.length + ' chars');

  var auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
  var browser = await chromium.launch({ headless: false });
  var ctx = await browser.newContext();
  await ctx.addCookies(auth.cookies || []);
  var page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Go to writer dashboard
  await page.goto('https://fanqienovel.com/main/writer/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(5000);

  if (page.url().includes('login')) {
    console.log('❌ Auth expired. Re-run fanqie-auto.cjs.');
    await browser.close();
    return;
  }

  console.log('✅ Logged in');

  // Find and click "创建章节"
  var clicked = await page.evaluate(function() {
    var els = document.querySelectorAll('span, a, button, div');
    for (var i = 0; i < els.length; i++) {
      if ((els[i].textContent || '').trim() === '创建章节') {
        els[i].click();
        return true;
      }
    }
    return false;
  });

  if (!clicked) {
    console.log('❌ 创建章节 button not found');
    await page.screenshot({ path: 'no-create-chapter.png' });
    await browser.close();
    return;
  }

  console.log('Clicked 创建章节');
  await sleep(5000);
  console.log('URL: ' + page.url());

  // Check for chapter title input
  var titleInput = page.locator('input[placeholder*="标题"], input[name*="title"], input[name*="chapter"]').first();
  if (await titleInput.count() > 0) {
    await titleInput.click();
    await sleep(300);
    await titleInput.fill('第一章 重来');
    console.log('Title filled');
  }

  // Check for chapter content editor - may use Draft.js or standard textarea
  var editor = page.locator('.public-DraftEditor-content, [contenteditable="true"], textarea').first();
  if (await editor.count() > 0) {
    await editor.click();
    await sleep(500);
    await page.keyboard.insertText(chapterText);
    console.log('Content pasted: ' + chapterText.length + ' chars');
  } else {
    console.log('No editor found, trying body...');
    // Try clicking in the main content area
    await page.mouse.click(600, 400);
    await sleep(500);
    await page.keyboard.insertText(chapterText);
  }
  await sleep(2000);

  await page.screenshot({ path: 'chapter-filled.png' });

  // Find and click publish
  var published = await page.evaluate(function() {
    var btns = document.querySelectorAll('button, span, a');
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || '').replace(/\s+/g, '');
      if (t === '发布' || t === '发布章节' || t === '提交' || t === '保存并发布') {
        btns[i].click();
        return t;
      }
    }
    return null;
  });

  if (published) {
    console.log('✅ Published via: ' + published);
  } else {
    console.log('⚠️ Publish button not found. Check screenshot.');
  }

  await sleep(3000);
  console.log('Final URL: ' + page.url());
  await browser.close();
  console.log('Done!');
}

main().catch(function(e) { console.error(e.message); process.exit(1); });
