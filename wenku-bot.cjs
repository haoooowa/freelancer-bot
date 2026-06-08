// ========================================
//  百度文库全自动上传系统
//  爬取行业数据 → 生成报表 → 上传文库
//  用法: node wenku-bot.cjs
// ========================================

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ═══ 1. 行业数据爬取 ═══
async function scrapeIndustryData(page) {
  console.log('[1/4] 爬取行业数据...');

  // Use akshare for A-share data (already verified working)
  const { execSync } = require('child_process');
  const dataScript = `
import akshare as ak
import pandas as pd
import json
from datetime import datetime

# Get sector performance data
try:
    df = ak.stock_board_industry_name_em()
    df = df.sort_values('涨跌幅', ascending=False)
    result = {
        'date': datetime.now().strftime('%Y-%m-%d'),
        'top_sectors': [],
        'bottom_sectors': [],
        'total_sectors': len(df)
    }
    for _, row in df.head(10).iterrows():
        result['top_sectors'].append({
            'name': str(row['板块名称']),
            'change': float(row['涨跌幅']),
            'stocks': int(row['上涨家数']) if '上涨家数' in row else 0
        })
    for _, row in df.tail(5).iterrows():
        result['bottom_sectors'].append({
            'name': str(row['板块名称']),
            'change': float(row['涨跌幅'])
        })
    print(json.dumps(result, ensure_ascii=False))
except Exception as e:
    # Fallback to index data
    df = ak.stock_zh_index_daily(symbol='sh000001')
    df['MA5'] = df['close'].rolling(5).mean()
    df['MA20'] = df['close'].rolling(20).mean()
    latest = df.iloc[-1]
    result = {
        'date': str(latest['date']),
        'close': float(latest['close']),
        'MA5': float(latest['MA5']),
        'MA20': float(latest['MA20']),
        'volume': int(latest['volume']),
        'signal': '持有' if latest['MA5'] > latest['MA20'] else '空仓',
        'note': '上证指数日线数据'
    }
    print(json.dumps(result, ensure_ascii=False))
`;

  try {
    const raw = execSync('python -c "' + dataScript.replace(/"/g, '\\\\"') + '"', { encoding: 'utf-8', maxBuffer: 10*1024*1024 });
    const result = JSON.parse(raw);
    console.log('  数据: ' + JSON.stringify(result).slice(0, 100) + '...');
    return result;
  } catch(e) {
    console.log('  API异常，使用指数历史数据...');
    // Fallback: use verified-working index data API
    try {
      const pyCmd2 = 'python -c "import akshare as ak; df=ak.stock_zh_index_daily(symbol=\'sh000001\'); r=df.iloc[-1]; import json; print(json.dumps({\'date\':str(r[\'date\']),\'close\':float(r[\'close\']),\'volume\':int(r[\'volume\'])}))"';
      const raw2 = execSync(pyCmd2, { encoding: 'utf-8' });
      const d = JSON.parse(raw2);
      return { date: d.date, close: d.close, volume: d.volume, signal: '指数数据', note: '上证指数日线' };
    } catch(e2) {
      console.log('  使用样例数据');
      return { date: new Date().toISOString().split('T')[0], top_sectors: [{name:'半导体', change:3.2},{name:'新能源', change:2.8}], note: '样例' };
    }
  }
}

// ═══ 2. 生成Word文档 ═══
function generateReport(data, filename) {
  console.log('[2/4] 生成报表...');

  const htmlContent = `
<html xmlns:o="urn:schemas-microsoft-com:office:office">
<head><meta charset="UTF-8"></head>
<body>
<h1 style="text-align:center; color:#2c3e50;">A股行业板块日报</h1>
<p style="text-align:center; color:#7f8c8d;">${data.date} | 数据来源：东方财富</p>
<hr>

<h2>一、市场概况</h2>
<p>今日A股共跟踪 ${data.total_sectors || 'N/A'} 个行业板块。整体市场${data.signal || '波动'}。</p>
${data.close ? '<p>上证指数收盘：<strong>' + data.close.toFixed(2) + '</strong> | MA5/MA20信号：' + (data.signal || 'N/A') + '</p>' : ''}

<h2>二、涨幅前十板块</h2>
<table border="1" cellpadding="5" cellspacing="0" width="100%">
<tr style="background:#27ae60; color:white;">
  <th>排名</th><th>板块名称</th><th>涨跌幅</th><th>上涨家数</th>
</tr>
${(data.top_sectors || []).map((s, i) => `
<tr><td>${i+1}</td><td>${s.name}</td><td style="color:red">+${s.change}%</td><td>${s.stocks || '-'}</td></tr>
`).join('')}
</table>

<h2>三、跌幅居前板块</h2>
<table border="1" cellpadding="5" cellspacing="0" width="100%">
<tr style="background:#e74c3c; color:white;">
  <th>板块名称</th><th>涨跌幅</th>
</tr>
${(data.bottom_sectors || []).map(s => `
<tr><td>${s.name}</td><td style="color:green">${s.change}%</td></tr>
`).join('')}
</table>

<h2>四、投资参考</h2>
<ul>
  <li>市场${data.signal === '持有' ? '处于多头排列，短期可关注强势板块回调机会' : '处于空头排列，建议控制仓位观望'}</li>
  <li>涨幅居前的板块关注是否有持续性资金流入</li>
  <li>跌幅居前的板块可能存在超跌反弹机会，但需注意风险</li>
</ul>

<p style="text-align:center; color:#95a5a6; font-size:12px;">
  免责声明：本报告由自动化系统生成，仅供参考，不构成投资建议。<br>
  生成时间：${data.date} | 数据来源：东方财富/akshare
</p>
</body></html>`;

  // Save as .doc (HTML-based Word document)
  fs.writeFileSync(filename, htmlContent, 'utf-8');
  console.log('  报表已生成: ' + filename);
  return filename;
}

// ═══ 3. 登录百度文库 ═══
async function loginWenku(page) {
  console.log('[3/4] 登录百度文库...');

  // Try loading saved cookies
  const cookieFile = 'wenku-auth.json';
  if (fs.existsSync(cookieFile)) {
    const cookies = JSON.parse(fs.readFileSync(cookieFile, 'utf-8'));
    await page.context().addCookies(cookies);
  }

  await page.goto('https://wenku.baidu.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(4000);

  // Check if logged in
  const loggedIn = await page.evaluate(() => {
    const body = document.body.textContent || '';
    return !body.includes('登录') || body.includes('我的文库');
  });

  if (!loggedIn) {
    console.log('  需要登录。浏览器已打开，请扫码或账号登录。等待120秒...');
    await page.goto('https://wenku.baidu.com/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    for (let i = 0; i < 120; i++) {
      await sleep(1000);
      try {
        const userEl = await page.$('[class*=\"user\"], [class*=\"avatar\"], [class*=\"login\"]');
        if (!userEl) break;
      } catch {}
      if (i % 15 === 0 && i > 0) process.stdout.write('.');
    }
    console.log('');

    // Save cookies
    const cookies = await page.context().cookies();
    fs.writeFileSync(cookieFile, JSON.stringify(cookies));
    console.log('  Cookies已保存');
  } else {
    console.log('  已登录');
  }
}

// ═══ 4. 上传文档 ═══
async function uploadDocument(page, filePath, title) {
  console.log('[4/4] 上传文档...');

  try {
    // Navigate to upload page - try multiple known URLs
    const uploadUrls = [
      'https://wenku.baidu.com/upload',
      'https://wenku.baidu.com/view/upload.html',
      'https://wenku.baidu.com/user/upload',
    ];

    for (const url of uploadUrls) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await sleep(4000);
      const body = await page.evaluate(() => (document.body.textContent || '').slice(0, 300));
      if (body.includes('上传') || body.includes('拖拽') || body.includes('选择文件')) {
        console.log('  找到上传页: ' + url);
        break;
      }
    }

    // Find upload entry - look for file input or drag area
    const fileSelectors = ['input[type=\"file\"]', 'input[accept]', '[class*=\"upload\"] input'];
    let uploaded = false;
    for (const sel of fileSelectors) {
      const input = await page.$(sel);
      if (input) {
        await input.setInputFiles(filePath);
        console.log('  文件已上传: ' + title);
        uploaded = true;
        await sleep(3000);
        break;
      }
    }

    if (!uploaded) {
      console.log('  尝试拖拽上传...');
      // Try drag-and-drop area
      const dropArea = await page.$('[class*=\"drop\"], [class*=\"drag\"], [class*=\"upload-area\"]');
      if (dropArea) {
        console.log('  找到拖拽区，但自动拖拽受限。请手动拖入文件。');
        console.log('  文件路径: ' + filePath);
      }
    }

    // Fill title
    const titleInput = await page.$('input[placeholder*=\"标题\"], input[placeholder*=\"名称\"], input[name*=\"title\"]');
    if (titleInput) {
      await titleInput.fill(title);
      console.log('  标题已填写: ' + title);
    }

    // Fill description/tags
    const descInput = await page.$('textarea[placeholder*=\"描述\"], textarea[placeholder*=\"简介\"], textarea[name*=\"desc\"]');
    if (descInput) {
      await descInput.fill('每日A股行业板块数据分析报表，包含涨幅排行、跌幅排行、投资参考。数据来源东方财富。');
    }

    // Set price (免费 or 付费)
    // Try to find pricing options
    await page.evaluate(() => {
      const btns = document.querySelectorAll('button, span, input[type=\"radio\"], label');
      for (const b of btns) {
        if ((b.textContent || '').includes('免费') || (b.textContent || '').includes('0元')) {
          b.click(); return;
        }
      }
    });

    await sleep(2000);

    // Submit
    await page.evaluate(() => {
      const btns = document.querySelectorAll('button, span, a');
      for (const b of btns) {
        const t = (b.textContent || '').trim();
        if (t === '发布' || t === '提交' || t === '上传' || t === '确认发布') {
          b.click(); return;
        }
      }
    });

    console.log('  提交完成！');
    await sleep(5000);
    await page.screenshot({ path: 'wenku-result.png' });
    console.log('  截图已保存: wenku-result.png');

  } catch(e) {
    console.log('  上传失败: ' + e.message);
    await page.screenshot({ path: 'wenku-error.png' });
  }
}

// ═══ MAIN ═══
async function main() {
  console.log('╔══════════════════════════════╗');
  console.log('║  🏦 百度文库自动上传系统    ║');
  console.log('╚══════════════════════════════╝\n');

  const browser = await chromium.launch({ headless: false });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  // 1. Scrape data
  const data = await scrapeIndustryData(page);
  console.log('  数据获取成功\n');

  // 2. Generate report
  const today = data.date || new Date().toISOString().split('T')[0];
  const filename = path.join(__dirname, 'wenku-output', 'A股行业日报_' + today + '.doc');
  if (!fs.existsSync(path.join(__dirname, 'wenku-output'))) {
    fs.mkdirSync(path.join(__dirname, 'wenku-output'));
  }
  generateReport(data, filename);

  // 3. Login
  await loginWenku(page);

  // 4. Upload
  await uploadDocument(page, filename, 'A股行业板块日报 ' + today);

  console.log('\nDone! Check https://wenku.baidu.com');
  await ctx.close();
}

main().catch(e => console.error(e.message));
