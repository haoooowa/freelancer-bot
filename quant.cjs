// ========================================
//  量化分析工具箱
//  数据拉取 + 技术指标 + 简单策略
// ========================================

const { execSync } = require('child_process');
const fs = require('fs');

function python(cmd) {
  try {
    return execSync('python -c "' + cmd.replace(/"/g, '\\"') + '"', { encoding: 'utf-8', maxBuffer: 10*1024*1024 });
  } catch(e) {
    return 'Error: ' + e.message;
  }
}

// ═══ 1. 股票行情 ═══
function getQuote(symbol) {
  const code = symbol.startsWith('6') ? 'sh' + symbol : 'sz' + symbol;
  const script = `
import akshare as ak
df = ak.stock_zh_index_daily(symbol='${code}')
print(df.tail(10).to_string())
`;
  return python(script);
}

// ═══ 2. 移动平均线策略 ═══
function maStrategy(symbol, short, long) {
  const code = symbol.startsWith('6') ? 'sh' + symbol : 'sz' + symbol;
  const script = `
import akshare as ak
import pandas as pd
df = ak.stock_zh_index_daily(symbol='${code}')
df['MA${short}'] = df['close'].rolling(${short}).mean()
df['MA${long}'] = df['close'].rolling(${long}).mean()
# Signal: MA short crosses above MA long = buy, below = sell
df['signal'] = 0
df.loc[df['MA${short}'] > df['MA${long}'], 'signal'] = 1
df.loc[df['MA${short}'] < df['MA${long}'], 'signal'] = -1
df['position'] = df['signal'].diff()
# Last 5 signals
last = df.tail(20)
buy_signals = last[last['position'] == 2]
sell_signals = last[last['position'] == -2]

latest = df.iloc[-1]
print(f"最新收盘: {latest['close']:.2f}")
print(f"MA${short}: {latest['MA${short}']:.2f}")
print(f"MA${long}: {latest['MA${long}']:.2f}")
print(f"当前信号: {'持有' if latest['signal']==1 else '空仓'}")

if len(buy_signals) > 0:
    last_buy = buy_signals.iloc[-1]
    print(f"最近买入信号: {last_buy['date']} @ {last_buy['close']:.2f}")

# Calculate returns
df['returns'] = df['close'].pct_change() * df['signal'].shift(1)
total_return = (1 + df['returns']).prod() - 1
print(f"策略累计收益: {total_return*100:.1f}%")
`;
  return python(script);
}

// ═══ 3. 市场热度 ═══
function marketHeat() {
  const script = `
import akshare as ak
df = ak.stock_zh_a_spot_em()
up = len(df[df['涨跌幅'] > 0])
down = len(df[df['涨跌幅'] < 0])
total = len(df)
print(f'上涨: {up} ({up/total*100:.0f}%)')
print(f'下跌: {down} ({down/total*100:.0f}%)')
print(f'涨停: {len(df[df[chr(28072)+chr(36300)+chr(24133)] >= 9.5])}')
print(f'跌停: {len(df[df[chr(28072)+chr(36300)+chr(24133)] <= -9.5])}')

# Top gainers
top = df.nlargest(5, chr(28072)+chr(36300)+chr(24133))
print()
print('涨幅 Top 5:')
for _, row in top.iterrows():
    print(f"  {row[chr(21517)+chr(31216)]}: {row[chr(28072)+chr(36300)+chr(24133)]:.1f}%")
`;
  return python(script);
}

// ═══ 4. 加密货币行情 ═══
function cryptoPrice() {
  const script = `
import ccxt
exchange = ccxt.binance()
ticker = exchange.fetch_ticker('BTC/USDT')
print(f"BTC: \${ticker['last']:,.0f}")
print(f"24h 涨跌: {ticker['percentage']:.1f}%")
print(f"24h 成交量: \${ticker['quoteVolume']:,.0f}")

ticker2 = exchange.fetch_ticker('ETH/USDT')
print(f"\\nETH: \${ticker2['last']:,.0f}")
print(f"24h 涨跌: {ticker2['percentage']:.1f}%")
`;
  return python(script);
}

// ═══ CLI ═══
const args = process.argv.slice(2);
const cmd = args[0];

if (cmd === 'quote' && args[1]) {
  console.log(getQuote(args[1]));
} else if (cmd === 'ma' && args[1]) {
  console.log(maStrategy(args[1], parseInt(args[2])||5, parseInt(args[3])||20));
} else if (cmd === 'heat') {
  console.log(marketHeat());
} else if (cmd === 'crypto') {
  console.log(cryptoPrice());
} else {
  console.log('量化工具 - 用法:');
  console.log('  node quant.cjs quote 000001   # 上证指数行情');
  console.log('  node quant.cjs ma 000001 5 20  # 均线策略回测');
  console.log('  node quant.cjs heat           # 市场热度');
  console.log('  node quant.cjs crypto         # 加密货币行情');
}
