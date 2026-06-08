const { chromium } = require('playwright');
const path = require('path');

const ANSWERS = [
  {
    qid: '66397786',
    text: '成龙今年七十二了。\n\n七十二岁的人在干嘛？我爷爷七十二的时候每天下午去公园下象棋，风雨无阻。成龙七十二的时候在拍《熊猫计划2》，从三楼跳下来不用替身。\n\n有人说他是为了钱。我笑了。他缺钱吗？他这些年捐了多少学校你们查查。\n\n也有人说他是闲不住。这个倒是接近真相了。\n\n有一种人，他的存在感是通过「做事」来确认的。你让他停下来，他不是在休息，他是在腐烂。成龙就是这个类型。\n\n我看过一个他的采访，主持人问他为什么不退休。他想了一下说：「我不知道不拍电影我还能干什么。」\n\n这句话听着心酸，但其实是很多人的真实处境。不是没有钱退休，是退了休以后不知道自己是谁。\n\n我们这代人在网上讨论「躺平」，讨论「FIRE」，讨论「三十五岁退休」。但成龙从来不讨论这些。他不是在表演勤奋，他是真的需要工作来让自己感觉到：我还活着，我还有用，我还能打。\n\n你可以说他老派。也可以说他跟不上时代。但他七十多岁还在片场跳楼这件事本身——已经是一种活法了。不一定对，但至少真实。\n\n有时候我觉得，我们太执着于「什么时候可以不干了」，却很少问自己：「不干了以后，我干什么。」\n\n成龙可能从来没问过这个问题。他一直在干，所以不需要答案。',
  },
  {
    qid: '2044097490492904806',
    text: '这事我看了来气。\n\n一个女生拿到酒店正式Offer，辞掉上一份工作，四天后酒店说岗位取消了，赔一个月工资了事。\n\n注意时间线：她辞了工作 → Offer被取消 → 赔偿一个月。\n\n也就是说，她现在的状态是：旧工作没了，新工作也没了，手里捏着一个月的赔偿金。然后要重新找工作。\n\n这种情况在法律上叫「缔约过失责任」。简单说：你让我相信合同会成立，我基于这个信任做了实质性改变（比如辞职），然后你反悔了。这不仅仅是赔一个月工资能解决的。\n\n但在现实中呢？大部分人自认倒霉。因为打官司太麻烦，律师费可能比赔偿金还高。\n\n我有一个建议：下次遇到这种情况，不要直接辞职。\n\n拿到Offer以后，跟新公司说「我需要一个月交接」。这一个月里，让新公司把入职流程跑完——背景调查、体检、合同盖章。全部跑完，确定铁板钉钉了，再提离职。\n\n这不是不信任对方。这是成年人该有的风险意识。\n\n公司取消Offer只需要一封邮件。你重新找工作需要两个月。双方的风险不对称。你用一个月交接来对冲这个不对称，天经地义。\n\n最后说一句：这家酒店叫「杭州青山湖美爵酒店」。我记住了。不是因为它取消Offer——是因为它以为赔一个月工资就了事了。希望它下次招人的时候，候选人都在知乎上搜过它的名字。',
  },
  {
    qid: '2044381381808100105',
    text: '看到这个标题我笑了。\n\n「绝对安全」的是数学，是密码学，是去中心化的账本。\n\n但不安全的是交易所，是钱包，是人。\n\n美国政府没收伊朗的加密资产，没收的不是区块链上的币——没收的是交易所里的账户，是托管钱包，是中心化的入口。\n\n换句话说，比特币本身没有被「没收」——但你把比特币放在一个受美国管辖的交易所里，人家当然能冻结你。\n\n这就好比：你的钱是安全的，但你把它存在别人家保险柜里，别人把保险柜搬走了，你喊「不是说钱是安全的吗」。\n\n加密货币行业一直在讲一个叙事：「没有中间商，没有政府能管你」。但现实是，绝大多数人根本不自己管理私钥。他们把钱放在币安、Coinbase、OKX——而这些平台全部在各国政府的监管之下。\n\n所以不是加密货币被没收了。是你把去中心化的资产，存进了中心化的银行，然后被中心化的政府没收了。\n\n这个故事的哲学内核：技术的自由，和人的懒惰，永远在打仗。而且人的懒惰每次都会赢。\n\n只要大部分人依然选择「把钱放交易所比较方便」，那么政府就永远有办法通过控制交易所来控制加密货币。中本聪设计的自由，被用户亲手交还给了权力。',
  },
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function post(page, a) {
  const url = 'https://www.zhihu.com/question/' + a.qid + '/write';
  console.log('Posting: Q' + a.qid);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(5000);
    const editor = await page.$('.public-DraftEditor-content');
    if (!editor) { console.log('  No editor'); return false; }
    await editor.click();
    await sleep(500);
    await page.keyboard.insertText(a.text);
    console.log('  Typed ' + a.text.length + ' chars');
    await sleep(2000);
    const done = await page.evaluate(() => {
      for (const b of document.querySelectorAll('button')) {
        const t = (b.textContent || '').replace(/\s+/g, '');
        if (t === '发布' || t === '提交回答' || t === '发布回答') { b.click(); return t; }
      }
      return null;
    });
    console.log(done ? '  OK' : '  No button');
    if (done) await sleep(3000);
    return !!done;
  } catch(e) { console.log('  Error'); return false; }
}

(async () => {
  const ctx = await chromium.launchPersistentContext(
    path.join('C:/Users/123456/AppData/Local/Google/Chrome/User Data', 'Default'),
    { headless: false, channel: 'chrome' }
  );
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  let ok = 0;
  for (const a of ANSWERS) {
    if (await post(page, a)) ok++;
    await sleep(3000);
  }
  console.log(ok + '/' + ANSWERS.length + ' posted');
  await ctx.close();
})();
