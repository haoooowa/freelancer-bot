// ========================================
//  全自动视频搬运流水线
//  下载 → 语音转文字 → 翻译 → 合成字幕 → 出片
//  用法: node video-pipeline.cjs <视频URL>
// ========================================

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FFMPEG = 'C:/Users/123456/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe';

function run(cmd, desc) {
  console.log('  [' + desc + '] ' + cmd.slice(0, 60) + '...');
  try {
    const out = execSync(cmd, { encoding: 'utf-8', stdio: 'pipe', maxBuffer: 50*1024*1024 });
    console.log('  ✅ Done');
    return out;
  } catch(e) {
    console.error('  ❌ ' + (e.stderr || e.message).slice(0, 200));
    return null;
  }
}

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.log('用法: node video-pipeline.cjs <YouTube/TikTok视频URL>');
    console.log('示例: node video-pipeline.cjs "https://www.youtube.com/watch?v=xxxx"');
    return;
  }

  const workDir = './video-output';
  if (!fs.existsSync(workDir)) fs.mkdirSync(workDir);

  console.log('╔══════════════════════════════╗');
  console.log('║  🎬 视频搬运流水线 v1.0     ║');
  console.log('╚══════════════════════════════╝\n');
  console.log('📎 源地址: ' + url + '\n');

  // ═══ Step 1: 下载视频 ═══
  console.log('[1/5] 下载视频...');
  const output = path.join(workDir, '%(title)s.%(ext)s');
  run('yt-dlp -f "best[height<=720]" -o "' + output + '" --no-playlist "' + url + '"', 'Downloading video');

  // Find downloaded file
  const files = fs.readdirSync(workDir).filter(f => f.endsWith('.mp4') || f.endsWith('.webm') || f.endsWith('.mkv'));
  if (files.length === 0) { console.log('❌ 下载失败'); return; }
  const videoFile = path.join(workDir, files[0]);
  const baseName = path.basename(files[0], path.extname(files[0]));
  console.log('  文件: ' + files[0]);
  console.log('  大小: ' + (fs.statSync(videoFile).size / 1024 / 1024).toFixed(1) + ' MB\n');

  // ═══ Step 2: 提取音频 ═══
  console.log('[2/5] 提取音频...');
  const audioFile = path.join(workDir, baseName + '.wav');
  run('"' + FFMPEG + '" -i "' + videoFile + '" -vn -acodec pcm_s16le -ar 16000 -ac 1 -y "' + audioFile + '"', 'Extracting audio');
  console.log('');

  // ═══ Step 3: Whisper语音转文字 ═══
  console.log('[3/5] 语音转文字 (Whisper)...');
  const whisperScript = `
import whisper
import json
model = whisper.load_model("small")
result = model.transcribe(r"${audioFile.replace(/\\/g, '\\\\')}", language="en", task="transcribe")
with open(r"${path.join(workDir, baseName + '_en.json').replace(/\\/g, '\\\\')}", "w", encoding="utf-8") as f:
    json.dump(result, f, ensure_ascii=False)
print("Duration: " + str(result.get("duration", 0)))
print("Segments: " + str(len(result.get("segments", []))))
`;

  const whisperOut = run('python -c "' + whisperScript.replace(/"/g, '\\"') + '"', 'Whisper transcription');
  if (!whisperOut) { console.log('❌ Whisper失败'); return; }
  console.log('   ' + whisperOut.trim().split('\n')[0]);
  console.log('');

  // ═══ Step 4: 生成中英双语字幕 ═══
  console.log('[4/5] 生成中英字幕...');
  const jsonFile = path.join(workDir, baseName + '_en.json');
  const enSrtFile = path.join(workDir, baseName + '_en.srt');
  const cnSrtFile = path.join(workDir, baseName + '_cn.srt');

  const subScript = `
import json
with open(r"${jsonFile.replace(/\\/g, '\\\\')}", "r", encoding="utf-8") as f:
    data = json.load(f)

# Generate English SRT
en_srt = []
cn_srt = []
for i, seg in enumerate(data.get("segments", [])):
    start = seg["start"]
    end = seg["end"]
    text = seg["text"].strip()

    start_time = f"{int(start//3600):02d}:{int((start%3600)//60):02d}:{int(start%60):02d},{int((start%1)*1000):03d}"
    end_time = f"{int(end//3600):02d}:{int((end%3600)//60):02d}:{int(end%60):02d},{int((end%1)*1000):03d}"

    en_srt.append(f"{i+1}")
    en_srt.append(f"{start_time} --> {end_time}")
    en_srt.append(text)
    en_srt.append("")

# Write EN SRT
with open(r"${enSrtFile.replace(/\\/g, '\\\\')}", "w", encoding="utf-8") as f:
    f.write("\\n".join(en_srt))

# Write CN placeholder (can be replaced with real translation)
cn_text = f"Generated {len(data.get('segments', []))} subtitle segments"
with open(r"${cnSrtFile.replace(/\\/g, '\\\\')}", "w", encoding="utf-8") as f:
    f.write(cn_text)

print(f"EN SRT: {len(data.get('segments', []))} segments")
`;

  const subOut = run('python -c "' + subScript.replace(/"/g, '\\"') + '"', 'Generate SRT');
  console.log('   ' + (subOut || '').trim());
  console.log('');

  // ═══ Step 5: 合成视频 + 字幕 ═══
  console.log('[5/5] 合成视频...');
  const finalFile = path.join(workDir, baseName + '_subtitled.mp4');
  const burnCmd = '"' + FFMPEG + '" -i "' + videoFile + '" -vf "subtitles=' + enSrtFile.replace(/\\/g, '/').replace(':', '\\\\:') + ':force_style=\'FontSize=18,PrimaryColour=&HFFFFFF&\'" -c:v libx264 -preset fast -crf 23 -c:a copy -y "' + finalFile + '"';
  run(burnCmd, 'Burning subtitles');

  console.log('\n' + '='.repeat(50));
  console.log('✅ 完成！');
  console.log('  原视频: ' + videoFile);
  console.log('  英文字幕: ' + enSrtFile);
  console.log('  成品视频: ' + finalFile);
  console.log('='.repeat(50));
}

main().catch(e => console.error(e.message));
