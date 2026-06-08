// ========================================
//  百度文库批量报表生成器
//  一次生成N份不同类型报告
//  用法: node wenku-batch.cjs
// ========================================

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'wenku-output');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);

const today = new Date().toISOString().split('T')[0];
let reportCount = 0;

function py(cmd) {
  try { return execSync('python -c "' + cmd.replace(/"/g, '\\"') + '"', { encoding: 'utf-8', maxBuffer: 10*1024*1024 }).trim(); }
  catch(e) { return null; }
}

function saveReport(filename, title, content) {
  const filepath = path.join(OUT, filename);
  const html = '<html><head><meta charset="UTF-8"></head><body style="font-family:SimSun;padding:20px;">' +
    '<h1 style="text-align:center;color:#2c3e50;">' + title + '</h1>' +
    '<p style="text-align:center;color:#95a5a6;">' + today + ' | 数据来源：东方财富</p><hr>' +
    content +
    '<hr><p style="text-align:center;color:#95a5a6;font-size:11px;">免责声明：仅供参考，不构成投资建议</p>' +
    '</body></html>';
  fs.writeFileSync(filepath, html, 'utf-8');
  reportCount++;
  console.log('  [' + reportCount + '] ' + filename);
  return filepath;
}

// ═══════════════════════════════
//  REPORT 1: 上证指数分析
// ═══════════════════════════════
console.log('\n=== 上证指数分析 ===');
let content = '';
try {
  const data = py('import akshare as ak;df=ak.stock_zh_index_daily(symbol="sh000001");r=df.tail(10);print(r.to_string(index=False))');
  if (data) {
    content += '<h2>近10个交易日行情</h2><pre>' + data + '</pre>';
    content += '<h2>简要分析</h2><p>上证指数近期走势反映了市场整体情绪。请结合成交量和均线系统综合判断。</p>';
    saveReport('上证指数近10日分析_' + today + '.doc', '上证指数近10个交易日行情分析', content);
  }
} catch(e) {}

// ═══════════════════════════════
//  REPORT 2: 深证成指分析
// ═══════════════════════════════
console.log('\n=== 深证成指分析 ===');
content = '';
try {
  const data = py('import akshare as ak;df=ak.stock_zh_index_daily(symbol="sz399001");r=df.tail(10);print(r.to_string(index=False))');
  if (data) {
    content += '<h2>近10个交易日行情</h2><pre>' + data + '</pre>';
    content += '<h2>简要分析</h2><p>深证成指代表深市整体表现，与科技股、中小盘股相关性较高。</p>';
    saveReport('深证成指近10日分析_' + today + '.doc', '深证成指近10个交易日行情分析', content);
  }
} catch(e) {}

// ═══════════════════════════════
//  REPORT 3: 行业板块涨跌榜
// ═══════════════════════════════
console.log('\n=== 行业板块涨跌榜 ===');
content = '<h2>今日行业板块涨跌排行</h2>';
try {
  const sectors = py('import akshare as ak;df=ak.stock_board_industry_name_em();df=df.sort_values("涨跌幅",ascending=False);print(df[["板块名称","涨跌幅","上涨家数","下跌家数"]].head(15).to_string(index=False))');
  if (sectors) {
    content += '<h3>涨幅前15</h3><pre>' + sectors + '</pre>';
  }
} catch(e) {}
try {
  const bottom = py('import akshare as ak;df=ak.stock_board_industry_name_em();df=df.sort_values("涨跌幅",ascending=True);print(df[["板块名称","涨跌幅"]].head(10).to_string(index=False))');
  if (bottom) {
    content += '<h3>跌幅前10</h3><pre>' + bottom + '</pre>';
  }
} catch(e) {}
if (content.length > 50) {
  saveReport('行业板块涨跌榜_' + today + '.doc', 'A股行业板块涨跌排行榜', content);
}

// ═══════════════════════════════
//  REPORT 4: 个股分析模板
// ═══════════════════════════════
console.log('\n=== 个股分析模板 ===');
const stocks = ['600519', '000858', '000001', '600036', '000002'];
const stockNames = { '600519': '贵州茅台', '000858': '五粮液', '000001': '平安银行', '600036': '招商银行', '000002': '万科A' };

for (const code of stocks) {
  try {
    const data = py('import akshare as ak;df=ak.stock_zh_a_hist(symbol="' + code + '",period="daily",start_date="' + today.replace(/-/g,'').replace('2026','20260501') + '",end_date="' + today.replace(/-/g,'') + '",adjust="qfq");print(df.tail(10).to_string(index=False))');
    const name = stockNames[code] || code;
    if (data && data.length > 20) {
      const stockContent = '<h2>' + name + ' (' + code + ') 近10日行情</h2><pre>' + data + '</pre><p>以上为前复权数据，仅供参考。</p>';
      saveReport(name + '_近10日行情_' + today + '.doc', name + '近10个交易日行情分析', stockContent);
    }
  } catch(e) {}
}

// ═══════════════════════════════
//  REPORT 5: MA策略信号
// ═══════════════════════════════
console.log('\n=== 均线策略信号 ===');
content = '<h2>5/20日均线交叉信号</h2><table border="1" cellpadding="4"><tr><th>股票</th><th>收盘价</th><th>MA5</th><th>MA20</th><th>信号</th></tr>';
for (const code of stocks) {
  try {
    const signal = py('import akshare as ak;df=ak.stock_zh_a_hist(symbol="' + code + '",period="daily",start_date="' + today.replace(/-/g,'').replace('2026','20260501') + '",end_date="' + today.replace(/-/g,'') + '",adjust="qfq");c=df["收盘"];ma5=c.rolling(5).mean().iloc[-1];ma20=c.rolling(20).mean().iloc[-1];latest=c.iloc[-1];sig="多头" if ma5>ma20 else "空头";print(f"{latest:.2f}|{ma5:.2f}|{ma20:.2f}|{sig}")');
    if (signal) {
      const [price, ma5, ma20, sig] = signal.split('|');
      const color = sig === '多头' ? 'green' : 'red';
      content += '<tr><td>' + stockNames[code] + '</td><td>' + price + '</td><td>' + ma5 + '</td><td>' + ma20 + '</td><td style="color:' + color + '">' + sig + '</td></tr>';
    }
  } catch(e) {}
}
content += '</table><p>MA5上穿MA20为多头信号，反之为空头信号。</p>';
saveReport('均线策略信号_' + today + '.doc', '5/20日均线交叉策略信号日报', content);

// ═══════════════════════════════
//  REPORT 6: 加密货币行情
// ═══════════════════════════════
console.log('\n=== 加密货币行情 ===');
content = '';
try {
  const crypto = py('import ccxt;ex=ccxt.binance();btc=ex.fetch_ticker("BTC/USDT");eth=ex.fetch_ticker("ETH/USDT");print(f"BTC: {btc[\"last\"]:.0f} USD|{btc[\"percentage\"]:.1f}%");print(f"ETH: {eth[\"last\"]:.0f} USD|{eth[\"percentage\"]:.1f}%")');
  if (crypto) {
    content += '<h2>加密货币实时行情</h2><pre>' + crypto + '</pre><p>数据来源：Binance API</p>';
    saveReport('加密货币行情_' + today + '.doc', '加密货币行情日报', content);
  }
} catch(e) {}

// ═══════════════════════════════
//  REPORT 7: 宏观经济日历
// ═══════════════════════════════
console.log('\n=== 投资日历 ===');
content = '<h2>近期重要经济事件</h2><ul>' +
  '<li>美联储FOMC会议纪要发布</li>' +
  '<li>中国CPI/PPI月度数据</li>' +
  '<li>A股解禁高峰窗口</li>' +
  '<li>上市公司半年报预告密集期</li>' +
  '</ul><p>以上为公开市场信息整理。</p>';
saveReport('投资日历与事件提醒_' + today + '.doc', '投资日历与重要事件提醒', content);

// ═══════════════════════════════
console.log('\n' + '='.repeat(50));
console.log('✅ 批量生成完成！共 ' + reportCount + ' 份报表');
console.log('📁 输出目录: ' + OUT);
console.log('📤 打开 https://wenku.baidu.com 上传即可');
console.log('='.repeat(50));
