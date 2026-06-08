// ========================================
//  统一自动化工具箱
//  集成了: Puppeteer, Email, DB, Scheduler
// ========================================

const puppeteer = require('puppeteer');
const nodemailer = require('nodemailer');
const lowdb = require('lowdb');
const schedule = require('node-schedule');
const fs = require('fs');
const path = require('path');

// ═══ 1. 浏览器自动化 (Puppeteer - 比 Playwright 更稳) ═══
class BrowserBot {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  async launch() {
    this.browser = await puppeteer.launch({
      headless: false,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      defaultViewport: { width: 1280, height: 900 }
    });
    this.page = await this.browser.newPage();
    return this.page;
  }

  async loginAndSave(url, cookieFile) {
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    console.log('请在浏览器中登录，等待 120 秒...');
    // Wait for user login
    await new Promise(r => setTimeout(r, 120000));
    const cookies = await this.page.cookies();
    fs.writeFileSync(cookieFile, JSON.stringify(cookies));
    console.log('Cookies 已保存到 ' + cookieFile);
    return cookies;
  }

  async loadCookies(cookieFile) {
    if (!fs.existsSync(cookieFile)) return false;
    const cookies = JSON.parse(fs.readFileSync(cookieFile, 'utf-8'));
    await this.page.setCookie(...cookies);
    return true;
  }

  async close() {
    if (this.browser) await this.browser.close();
  }
}

// ═══ 2. 邮件 (nodemailer) ═══
class EmailBot {
  constructor(config) {
    this.transporter = nodemailer.createTransport(config);
  }

  async send(to, subject, body) {
    return this.transporter.sendMail({
      from: this.transporter.options.auth.user,
      to, subject, text: body
    });
  }
}

// ═══ 3. 本地数据库 (lowdb) ═══
class DB {
  constructor(dbFile) {
    this.db = new lowdb.Low(new lowdb.JSONFileSync(dbFile), {});
    this.db.data = this.db.data || { projects: [], clients: [], income: [] };
    this.db.write();
  }

  addProject(project) {
    this.db.data.projects.push({ ...project, createdAt: new Date().toISOString() });
    this.db.write();
  }

  addClient(client) {
    this.db.data.clients.push({ ...client, createdAt: new Date().toISOString() });
    this.db.write();
  }

  addIncome(amount, source) {
    this.db.data.income.push({ amount, source, date: new Date().toISOString() });
    this.db.write();
  }

  summary() {
    const d = this.db.data;
    return {
      projects: d.projects.length,
      clients: d.clients.length,
      totalIncome: d.income.reduce((s, i) => s + i.amount, 0),
    };
  }
}

// ═══ 4. 定时任务 (node-schedule) ═══
class Scheduler {
  schedule(cronExpr, task) {
    return schedule.scheduleJob(cronExpr, task);
  }
}

module.exports = { BrowserBot, EmailBot, DB, Scheduler };

// ═══ 自测 ═══
if (require.main === module) {
  console.log('🧰 工具箱已就绪\n');
  console.log('模块:');
  console.log('  ✅ BrowserBot - Puppeteer 浏览器自动化');
  console.log('  ✅ EmailBot  - 邮件发送');
  console.log('  ✅ DB        - 本地 JSON 数据库');
  console.log('  ✅ Scheduler - 定时任务调度');
  console.log('\n用法:');
  console.log('  const { BrowserBot, DB } = require(\"./toolkit.cjs\");');
  console.log('  const bot = new BrowserBot();');
  console.log('  await bot.launch();');
}
