const { chromium } = require('playwright');
const path = require('path');

const ANSWERS = [
  {
    qid: '2040135563790005760',
    text: '哈哈哈哈这个问题我太喜欢了。\n\n先说结论：西游记这一段，本质上是**中国职场文化的原型剧本**。\n\n如来是怎么论证玉帝有资格当老大的？\n——「他自幼修持，苦历过一千七百五十劫。每劫该十二万九千六百年。」\n\n翻译成人话：他在这个位置上坐了很久，吃了很多苦。所以他配。\n\n你有没有觉得这个逻辑巨眼熟？\n\n你公司那个啥也不会的领导，开会时最喜欢说的不就是「我当年……」吗？\n我当年加班到凌晨三点。\n我当年被客户骂了整整一年。\n我当年工资才八百块。\n\n然后结论：所以我今天管你，天经地义。\n\n可是你仔细想想，这个逻辑其实很诡异。\n\n受过的苦，怎么能自动兑换成权力？\n我吃了很多苦 → 所以我配 → 所以你应该也吃同样的苦。这不叫论证，这叫创伤传递。\n\n孙悟空够能打了吧？大闹天宫的时候十万天兵拿他没办法。但在西游记的世界观里，能打没用。你得熬。\n\n所以猴子被压了五百年。不是因为他打不过——是因为论资排辈的话，你一个新来的凭什么翻天？\n\n最让我不舒服的是结尾。\n\n孙悟空最后成了斗战胜佛。翻译：熬够了，上岸了，被收编了。连孙悟空这种级别的反叛者，最后也没能逃出这套逻辑。这才是最细思极恐的。\n\n整段故事总结成一句话：**不要问规则对不对，先问问你熬了多少年。**\n\n我们吐槽了这么多年职场，原来根源在吴承恩那里。',
  },
  {
    qid: '2044435891645568508',
    text: '我第一反应和你们一样：清华美院硕士去做纹眉？这不浪费吗。\n\n然后我看了眼她的收入。月入十万。\n\n我闭嘴了。\n\n我们假设她走「正常路线」：\n- 去设计院，月薪八千到一万二\n- 去当大学老师，先读博，出来讲师八千起\n- 去互联网做UI，赶上这波裁员潮，三十多岁被优化\n\n然后她选了纹眉，月入十万。\n\n从经济学角度这叫什么？这叫理性人。从哲学角度这叫什么？这叫选了真实需求而不是虚假体面。\n\n我们社会有一个潜规则，我把它叫做「体面税」——你的收入里有一部分是用来购买体面的。\n\n坐办公室八千块钱一个月，体面。\n给人纹眉十万一个月，不体面。\n\n那这八万多的差价就是你付给「体面」的。你想付吗？反正我不想。\n\n这个女生最聪明的地方在哪——她没付这个税。她把清华给她的审美训练、美术功底、对细节的把控，全用在了一个别人觉得低端的行业里。结果呢？直接降维打击。\n\n其他纹眉师跟客户聊价格，她跟客户聊莫兰迪配色。你觉得客户会选谁。\n\n最后补一句扎心的：我猜骂她浪费学历的人，大概率月入不到她三分之一。',
  },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function postAnswer(page, qid, text, label) {
  const writeUrl = 'https://www.zhihu.com/question/' + qid + '/write';
  console.log('Posting: ' + label);

  try {
    await page.goto(writeUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(5000);

    const editor = await page.$('.public-DraftEditor-content');
    if (!editor) { console.log('  No editor'); return false; }

    await editor.click();
    await sleep(500);
    await page.keyboard.insertText(text);
    console.log('  Typed ' + text.length + ' chars');
    await sleep(2000);

    const done = await page.evaluate(() => {
      for (const b of document.querySelectorAll('button')) {
        const t = (b.textContent || '').replace(/\s+/g, '');
        if (t === '发布' || t === '提交回答' || t === '发布回答') {
          b.click(); return t;
        }
      }
      return null;
    });

    if (done) {
      console.log('  OK!');
      await sleep(3000);
      return true;
    }
    console.log('  No button');
    return false;
  } catch (e) {
    console.log('  Error: ' + e.message);
    return false;
  }
}

async function main() {
  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  let posted = 0;
  for (const a of ANSWERS) {
    if (await postAnswer(page, a.qid, a.text, a.qid.slice(0, 20))) posted++;
    await sleep(3000);
  }

  console.log(posted + '/' + ANSWERS.length + ' done');
  await sleep(2000);
  await ctx.close();
}

main().catch(console.error);
