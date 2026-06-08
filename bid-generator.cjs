const fs = require('fs');

// Portfolio showcase
const PORTFOLIO = [
  {
    name: '思想实验室',
    desc: '哲学思想实验互动网站，React + Vite构建，103个思想实验，包含交互式哲学人格测试（16型MBTI风格），响应式设计，Dark Academia暗黑学院风。',
    link: 'https://friendly-halva-d798c0.netlify.app',
    tags: ['React', 'Vite', 'CSS', '交互设计', 'Netlify部署'],
  },
  {
    name: '知乎自动化发布系统',
    desc: '基于Playwright的浏览器自动化系统，自动登录、填表、发布知乎文章/回答，支持剪贴板注入和键盘模拟。',
    tags: ['Playwright', 'Node.js', '自动化', '浏览器脚本'],
  },
  {
    name: '桌面文件智能整理',
    desc: '自动分类整理桌面文件，按类型归档到文件夹，支持中文文件名处理。',
    tags: ['自动化脚本', '文件处理', 'Bash/Shell'],
  },
];

function generateBid(project) {
  const { title, matchedSkills = [], platform } = project;
  const topSkill = matchedSkills[0] || '技术开发';

  // Estimate price based on match
  const basePrice = 500;
  const skillBonus = matchedSkills.length * 200;
  const estimatedPrice = basePrice + skillBonus;

  const relevantPortfolio = PORTFOLIO.filter(p =>
    p.tags.some(t => matchedSkills.includes(t))
  );

  const bid = `## 关于本项目

我对「${title.slice(0, 50)}」非常感兴趣。我专长于 ${matchedSkills.slice(0, 5).join('、')}，有相关的项目经验：

${relevantPortfolio.length > 0
  ? relevantPortfolio.map(p =>
    `- **${p.name}**：${p.desc}${p.link ? ` → ${p.link}` : ''}`
  ).join('\n')
  : `- 有多个 ${matchedSkills[0]} 相关项目经验，可提供源码预览`}

## 技术方案

1. **需求分析**：确认核心需求和交付标准
2. **技术选型**：根据项目需求选择最优技术栈（React/Vue/Node.js/Python）
3. **开发交付**：3-7天内完成初版，支持迭代修改
4. **部署上线**：包部署上线，提供1个月免费维护

## 报价

预估费用：**¥${estimatedPrice} - ¥${estimatedPrice + 1000}**
（根据详细需求确定，可议价）

## 联系方式

请在平台内联系我，我们可以进一步沟通需求细节。
`;

  return { projectTitle: title, bid, estimatedPrice, platform };
}

function main() {
  const projectsFile = 'projects.json';
  if (!fs.existsSync(projectsFile)) {
    console.log('没有找到抓取的项目数据，请先运行 scraper.cjs');
    return;
  }

  const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf-8'));
  const topProjects = projects.slice(0, 5);

  console.log(`📝 为前 ${topProjects.length} 个项目生成投标书...\n`);

  const bids = topProjects.map(generateBid);

  // Save all bids
  fs.writeFileSync('bids.json', JSON.stringify(bids, null, 2));

  // Print each bid
  bids.forEach((b, i) => {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`📋 投标 #${i + 1}: ${b.projectTitle.slice(0, 60)}`);
    console.log(`💰 报价: ¥${b.estimatedPrice}`);
    console.log(`${'='.repeat(60)}`);
    console.log(b.bid);
  });

  console.log(`\n✅ 所有投标书已保存到 bids.json`);
}

main();
