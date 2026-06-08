// ========================================
//  自动接单系统 - 控制面板
//  用法: node dashboard.cjs
// ========================================

const fs = require('fs');

const BANNER = `
╔══════════════════════════════════════════╗
║        🤖 自动接单机器人 v1.0            ║
╚══════════════════════════════════════════╝
`;

const MENU = `
请选择操作:
  [1] 抓取最新项目
  [2] 生成投标书
  [3] 查看已抓取的项目
  [4] 查看已生成的投标书
  [5] 一键执行全部（抓取+筛选+生成投标书）
  [0] 退出
`;

function showProjects() {
  if (!fs.existsSync('projects.json')) {
    console.log('\n❌ 还没有抓取项目数据，请先执行 [1] 抓取\n');
    return;
  }
  const projects = JSON.parse(fs.readFileSync('projects.json', 'utf-8'));
  console.log(`\n📊 共 ${projects.length} 个匹配项目:\n`);
  projects.slice(0, 20).forEach((p, i) => {
    console.log(`${i+1}. [${p.platform}] ${p.title.slice(0, 80)}`);
    console.log(`   技能: ${p.matchedSkills.join(', ')} | 匹配度: ${'⭐'.repeat(p.matchScore)}`);
  });
}

function showBids() {
  if (!fs.existsSync('bids.json')) {
    console.log('\n❌ 还没有生成投标书，请先执行 [2] 生成\n');
    return;
  }
  const bids = JSON.parse(fs.readFileSync('bids.json', 'utf-8'));
  console.log(`\n📝 共 ${bids.length} 份投标书\n`);
  bids.forEach((b, i) => {
    console.log(`${i+1}. ${b.projectTitle.slice(0, 60)}`);
    console.log(`   报价: ¥${b.estimatedPrice} | 平台: ${b.platform}`);
    console.log(`   标书长度: ${b.bid.length} 字符\n`);
  });
}

async function main() {
  console.log(BANNER);
  console.log(MENU);

  // Non-interactive mode: if --auto flag, run everything
  if (process.argv.includes('--auto')) {
    console.log('\n🤖 自动模式：执行全流程...\n');
    const { execSync } = require('child_process');
    execSync('node scraper-v2.cjs', { stdio: 'inherit' });
    execSync('node bid-generator.cjs', { stdio: 'inherit' });
    console.log('\n✅ 全流程完成！查看 bids.json 获取投标书\n');
    return;
  }

  // Interactive mode: read from stdin
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const ask = () => {
    rl.question('\n输入选项: ', async (answer) => {
      const choice = answer.trim();
      const { execSync } = require('child_process');

      switch(choice) {
        case '1':
          console.log('\n🔍 开始抓取项目...\n');
          execSync('node scraper-v2.cjs', { stdio: 'inherit' });
          break;
        case '2':
          console.log('\n📝 生成投标书...\n');
          execSync('node bid-generator.cjs', { stdio: 'inherit' });
          break;
        case '3':
          showProjects();
          break;
        case '4':
          showBids();
          break;
        case '5':
          console.log('\n🚀 一键执行全流程...\n');
          execSync('node scraper-v2.cjs', { stdio: 'inherit' });
          execSync('node bid-generator.cjs', { stdio: 'inherit' });
          console.log('\n✅ 完成！');
          showBids();
          break;
        case '0':
          console.log('\n👋 再见！');
          rl.close();
          process.exit(0);
        default:
          console.log('\n❓ 请输入 0-5 之间的数字');
      }
      ask();
    });
  };
  ask();
}

main();
