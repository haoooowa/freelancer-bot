import akshare as ak
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 70)
print("  A股量化选股器 v2.0 (基于日线数据)")
print("=" * 70)

# 一、获取全市场股票列表和最近N天数据
print("\n[1/3] 获取股票列表...")

# 用沪深300和中证500的成分股作为样本池
try:
    hs300 = ak.index_stock_cons_weight_csindex(symbol="000300")
    hs300_codes = hs300['成分券代码'].tolist()[:300]
    print(f"  沪深300: {len(hs300_codes)} 只")
except:
    hs300_codes = []

try:
    zz500 = ak.index_stock_cons_weight_csindex(symbol="000905")
    zz500_codes = zz500['成分券代码'].tolist()[:500]
    print(f"  中证500: {len(zz500_codes)} 只")
except:
    zz500_codes = []

# 合并去重
all_codes = list(set(hs300_codes + zz500_codes))
print(f"  总样本池: {len(all_codes)} 只")

if len(all_codes) == 0:
    print("成分股获取失败，换用上证50...")
    sz50 = ak.index_stock_cons_weight_csindex(symbol="000016")
    all_codes = sz50['成分券代码'].tolist()[:50]
    print(f"  上证50: {len(all_codes)} 只")

# 二、批量获取日线并计算指标
print("\n[2/3] 计算技术指标...")

results = []
errors = 0
max_stocks = min(300, len(all_codes))  # 限制数量避免超时

for i, code in enumerate(all_codes[:max_stocks]):
    if i % 50 == 0:
        print(f"  处理中... {i}/{max_stocks}")

    try:
        # 获取近60个交易日数据
        df = ak.stock_zh_a_hist(symbol=code, period='daily',
                                 start_date=(datetime.now() - timedelta(days=90)).strftime('%Y%m%d'),
                                 end_date=datetime.now().strftime('%Y%m%d'),
                                 adjust='qfq')
        if len(df) < 30:
            continue

        close = df['收盘']
        volume = df['成交量']
        high = df['最高']
        low = df['最低']

        latest_close = close.iloc[-1]
        prev_close = close.iloc[-2]

        # 涨跌幅
        chg = (latest_close / prev_close - 1) * 100

        # 均线
        ma5 = close.rolling(5).mean().iloc[-1]
        ma10 = close.rolling(10).mean().iloc[-1]
        ma20 = close.rolling(20).mean().iloc[-1]
        ma60 = close.rolling(60).mean().iloc[-1]

        # 成交量比
        vol_ma5 = volume.rolling(5).mean().iloc[-1]
        vol_ratio = volume.iloc[-1] / vol_ma5 if vol_ma5 > 0 else 1

        # RSI(14)
        delta = close.diff()
        gain = delta.where(delta > 0, 0).rolling(14).mean().iloc[-1]
        loss = (-delta.where(delta < 0, 0)).rolling(14).mean().iloc[-1]
        rs = gain / loss if loss > 0 else 100
        rsi = 100 - (100 / (1 + rs))

        # 布林带位置
        bb_mid = ma20
        bb_std = close.rolling(20).std().iloc[-1]
        bb_upper = bb_mid + 2 * bb_std
        bb_lower = bb_mid - 2 * bb_std
        bb_pos = (latest_close - bb_lower) / (bb_upper - bb_lower) * 100 if bb_upper != bb_lower else 50

        # ATR(14) 波动率
        tr = pd.concat([high - low, (high - close.shift()).abs(), (low - close.shift()).abs()], axis=1).max(axis=1)
        atr = tr.rolling(14).mean().iloc[-1]
        atr_pct = atr / latest_close * 100

        # 近5日涨跌幅
        chg_5d = (close.iloc[-1] / close.iloc[-6] - 1) * 100 if len(close) >= 6 else 0

        # 20日最高/最低位置
        high_20 = high.iloc[-20:].max()
        low_20 = low.iloc[-20:].min()
        price_pos_20 = (latest_close - low_20) / (high_20 - low_20) * 100 if high_20 != low_20 else 50

        results.append({
            'code': code,
            'name': df['股票名称'].iloc[-1] if '股票名称' in df.columns else code,
            'close': latest_close,
            'chg': chg,
            'chg_5d': chg_5d,
            'ma5': ma5,
            'ma20': ma20,
            'ma60': ma60,
            'vol_ratio': vol_ratio,
            'rsi': rsi,
            'bb_pos': bb_pos,
            'atr_pct': atr_pct,
            'price_pos_20': price_pos_20,
            'volume': volume.iloc[-1],
        })
    except Exception as e:
        errors += 1
        continue

df_results = pd.DataFrame(results)
print(f"\n  成功: {len(df_results)} 只, 失败: {errors} 只")

# 三、多策略筛选
print("\n[3/3] 策略筛选结果")
print("=" * 70)

def print_results(name, desc, data):
    print(f"\n{'─' * 70}")
    print(f"  {name}")
    print(f"  {desc}")
    print(f"{'─' * 70}")
    if len(data) == 0:
        print("  (无符合条件的股票)")
        return
    print(f"  {'代码':<8} {'名称':<8} {'收盘':>7} {'涨幅':>7} {'5日':>7} {'RSI':>6} {'量比':>5} {'布林':>5}")
    print(f"  {'─' * 60}")
    for _, row in data.head(12).iterrows():
        print(f"  {row['code']:<8} {row['name']:<8} {row['close']:>7.2f} {row['chg']:>6.1f}% {row['chg_5d']:>6.1f}% {row['rsi']:>6.0f} {row['vol_ratio']:>5.1f} {row['bb_pos']:>5.0f}%")

if len(df_results) == 0:
    print("\n无数据，请检查网络后重试")
    exit()

# 策略1: 均线多头排列 + 放量突破
s1 = df_results[(df_results['ma5'] > df_results['ma20']) &
                 (df_results['ma20'] > df_results['ma60']) &
                 (df_results['vol_ratio'] > 1.2) &
                 (df_results['chg'] > 1) &
                 (df_results['chg'] < 7)]
s1 = s1.nlargest(12, 'chg')
print_results("🔥 均线多头 + 放量突破", "MA5>MA20>MA60 + 量比>1.2 + 涨幅1%-7%", s1)

# 策略2: 回调至均线支撑
s2 = df_results[(df_results['close'] > df_results['ma20']) &
                 (df_results['close'] < df_results['ma5']) &
                 (df_results['chg'] > -4) & (df_results['chg'] < 1) &
                 (df_results['vol_ratio'] < 1.2)]
s2 = s2.nlargest(12, 'close')
print_results("🎯 回调至均线支撑", "站上MA20但跌破MA5 + 缩量 + 跌幅<4%", s2)

# 策略3: RSI超卖反弹
s3 = df_results[(df_results['rsi'] < 35) & (df_results['rsi'] > 20) &
                 (df_results['chg'] > -5) & (df_results['chg'] < 0) &
                 (df_results['price_pos_20'] < 30)]
s3 = s3.nsmallest(12, 'rsi')
print_results("🩹 RSI超卖反弹", "RSI 20-35 + 20日低位 + 跌幅收窄", s3)

# 策略4: 强势突破布林上轨
s4 = df_results[(df_results['bb_pos'] > 80) &
                 (df_results['vol_ratio'] > 1.5) &
                 (df_results['chg'] > 2)]
s4 = s4.nlargest(12, 'chg')
print_results("🚀 强势突破布林上轨", "布林位置>80% + 放量>1.5倍 + 涨幅>2%", s4)

print(f"\n{'=' * 70}")
print(f"  免责声明: 以上仅为量化筛选演示，不构成投资建议。")
print(f"  数据来源: akshare/东方财富")
print(f"{'=' * 70}")
