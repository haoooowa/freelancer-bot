const { chromium } = require('playwright');
const path = require('path');

const ANSWERS = [
  {
    qid: null, // will be found from hot list
    title: '西游记 如来 玉帝 苦难崇拜',
    text: '这个问题问得真好，我来从一个奇怪的角度补一刀。\n\n如来论证玉帝合法性用的是「历经一千七百五十劫」——翻译成现代话：我吃的苦比你多，所以我有资格管你。\n\n这个逻辑在《西游记》里没被质疑，因为整本书的逻辑就是「吃得苦中苦，方为人上人」。孙悟空够强了吧？但还是被压了五百年才「转正」。\n\n但仔细一想，这个逻辑其实挺可怕的。\n\n它意味着：\n1. 权威来自于受苦，而不是能力。你不需要证明你做得对，你只需要证明你受的苦够多。\n2. 苦难是可以「积累」的资本。我吃过的苦越多，我就越有资格让你也吃苦。\n3. 新来者必须「熬」。不管孙悟空多能打，你也得先被压五百年。\n\n这不就是很多人吐槽的职场文化吗？\n\n「我当年实习的时候天天加班到凌晨，你现在六点就走？」\n「我年轻的时候被师傅骂了三年，你现在被骂两句就受不了？」\n\n如来论证玉帝的逻辑，和很多领导论证自己权威的逻辑，本质上是同一套东西：**苦难的积累被当成合法性的来源**。\n\n但仔细想想，苦难本身不应该赋予任何人权力。一个人受过很多苦，最多说明他运气不好，或者他很坚韧——但不说明他对、他配、他有权。\n\n《西游记》没有质疑这个逻辑，孙悟空最后也被收编了，成了「斗战胜佛」——翻译一下：熬够了、上岸了、可以当管理层了。\n\n这才是最细思极恐的地方：连孙悟空这种反叛者，也没能逃出这个逻辑。',
  },
  {
    qid: null,
    title: '清华硕士 纹眉师 学历浪费',
    text: '先说结论：这不浪费，这是市场经济在打教育的脸。\n\n一个清华美院硕士去做纹眉师，月入十万。你说这是浪费学历——那你觉得她应该去干什么？\n\n去设计院画图纸？月入八千。\n去当大学老师？可能还得读博，出来讲师月入不过万。\n去互联网做 UI 设计？现在大厂裁员裁得比纹眉还勤。\n\n那她选月入十万的纹眉，从经济学角度叫理性人假设，从哲学角度叫她选择了**真实的需求而不是虚假的体面**。\n\n我们社会有一个隐藏的假设：高学历必须匹配高地位的工作。博士就该当教授，硕士就该当白领。但没人问：凭什么？\n\n学历是你交学费、花时间换来的能力证明，不是卖身契。清华没有在毕业证上印「此人不得从事纹眉行业」。\n\n反过来想，一个清华美院的人做纹眉：\n- 她审美碾压同行，这是直接竞争力\n- 她能跟高端客户聊艺术史，这是客户粘性\n- 她懂品牌营销，这是溢价能力\n\n这不是浪费学历，这是降维打击。\n\n「体面的贫穷」比「不体面的富裕」更高尚吗？如果你真这么想，那是被 PUA 了。\n\n最后说个扎心的：那些骂她浪费学历的人，大概率月入不到她的三分之一。',
  },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function postAnswer(page, qid, text, title) {
  const writeUrl = 'https://www.zhihu.com/question/' + qid + '/write';
  console.log('📤 ' + title.slice(0, 50));

  try {
    await page.goto(writeUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(5000);

    const editor = await page.$('.public-DraftEditor-content');
    if (!editor) { console.log('  ❌ Editor not found'); return false; }

    await editor.click();
    await sleep(500);
    await page.keyboard.insertText(text);
    console.log('  Typed ' + text.length + ' chars');
    await sleep(2000);

    const done = await page.evaluate(() => {
      for (const b of document.querySelectorAll('button')) {
        const t = (b.textContent || '').replace(/\\s+/g, '');
        if (t === '发布' || t === '提交回答' || t === '发布回答') {
          b.click();
          return t;
        }
      }
      return null;
    });

    if (done) {
      console.log('  ✅ Sent!');
      await sleep(3000);
      return true;
    }
    console.log('  ⚠️ No publish button');
    return false;
  } catch (e) {
    console.log('  ❌ ' + e.message);
    return false;
  }
}

async function main() {
  // First, find the actual question IDs from the hot list
  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // Go to hot list
  await page.goto('https://www.zhihu.com/hot', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(5000);

  // Find matching questions
  const matches = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[class*=\"HotItem\"] a, a[href*=\"/question/\"]'))
      .map(a => ({ text: a.textContent.trim(), href: a.href }))
      .filter(x => x.text.includes('西游记') || x.text.includes('清华') || x.text.includes('纹眉') || x.text.includes('硕士'))
      .map(x => {
        const m = x.href.match(/\/question\/(\d+)/);
        return m ? { qid: m[1], title: x.text.slice(0, 80), url: x.href.split('?')[0] } : null;
      })
      .filter(Boolean);
  });

  console.log('Found matching questions:');
  matches.forEach(m => console.log('  [' + m.qid + '] ' + m.title));

  // Map answers to QIDs
  const toPost = [];
  for (const m of matches) {
    if (m.title.includes('西游记') || m.title.includes('玉帝') || m.title.includes('如来')) {
      toPost.push({ qid: m.qid, text: ANSWERS[0].text, title: m.title });
    }
    if (m.title.includes('清华') || m.title.includes('纹眉') || m.title.includes('硕士')) {
      toPost.push({ qid: m.qid, text: ANSWERS[1].text, title: m.title });
    }
  }

  if (toPost.length === 0) {
    console.log('No matching questions found on hot list');
    await ctx.close();
    return;
  }

  console.log('\n🚀 Posting ' + toPost.length + ' answers...\n');

  let posted = 0;
  for (const a of toPost) {
    if (await postAnswer(page, a.qid, a.text, a.title)) posted++;
    await sleep(3000);
  }

  console.log('\n✅ ' + posted + '/' + toPost.length + ' answers posted');
  await sleep(2000);
  await ctx.close();
}

main().catch(console.error);
