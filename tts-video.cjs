// ========================================
//  全自动原创视频工厂（纯本地）
//  脚本 → TTS语音 → 合成视频 → 发布
//  不需要外网，不需要素材，不需要VPN
// ========================================

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FFMPEG = 'C:/Users/123456/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe';
const OUT_DIR = './video-output';
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

// ═══════════════════════════════════════════
//  CONFIG: Change these for each video
// ═══════════════════════════════════════════
const TITLE = '为什么人在洗澡时灵感最多';
const SCRIPT = [
  // [duration_seconds, text_for_subtitle]
  [3, '你有没有过这种经历？'],
  [3, '白天想了一整天都解决不了的问题'],
  [3, '洗澡的时候突然灵光一闪，答案自己冒出来了'],
  [2, '这不是玄学，这背后有扎实的科学依据'],
  [4, '加州大学圣塔芭芭拉分校的心理学家本杰明·贝尔德在2012年做了一个实验'],
  [4, '他让三组人分别进入休息、做简单任务和做复杂任务的状态'],
  [3, '结果发现，做简单重复任务的那组，后续创造力测试得分最高'],
  [3, '比专注任务组高出整整百分之四十'],
  [4, '贝尔德把这种现象叫做孵化效应'],
  [3, '当你的大脑不再专注思考，切换到放松模式时'],
  [4, '被压抑的那些看似无关的信息就会自由组合，产生新的连接'],
  [3, '洗澡刚好满足触发这个模式的两个条件'],
  [3, '第一，环境单调。水流声是天然的白噪音'],
  [3, '第二，动作自动化。涂沐浴露不需要动脑子'],
  [3, '所以下次卡壳的时候，别死磕'],
  [2, '去洗个澡试试'],
];
const BG_COLOR = '0x1a1a2e'; // Dark background
const FONT_COLOR = 'white';
const FONT_SIZE = 24;
const VIDEO_WIDTH = 720;
const VIDEO_HEIGHT = 1280; // 9:16 vertical (抖音/快手/头条)

function run(cmd, desc) {
  console.log('  [' + desc + ']');
  try {
    execSync(cmd, { stdio: 'pipe', maxBuffer: 100*1024*1024 });
    console.log('  -> OK');
    return true;
  } catch(e) {
    console.error('  -> FAIL: ' + (e.stderr || e.message).toString().slice(0, 200));
    return false;
  }
}

async function main() {
  const videoName = TITLE.replace(/[^a-zA-Z0-9一-鿿]/g, '_').slice(0, 20);
  console.log('Creating: ' + TITLE + '\n');

  // ═══ Step 1: TTS - Generate audio ═══
  console.log('[1/4] TTS 语音生成...');
  const audioFiles = [];
  let totalDuration = 0;

  for (let i = 0; i < SCRIPT.length; i++) {
    const [dur, text] = SCRIPT[i];
    const audioFile = path.join(OUT_DIR, videoName + '_seg' + i + '.wav');

    const pyScript = 'import pyttsx3\n' +
      'engine = pyttsx3.init()\n' +
      'engine.setProperty("rate", 160)\n' +
      'engine.setProperty("voice", "HKEY_LOCAL_MACHINE\\\\SOFTWARE\\\\Microsoft\\\\Speech\\\\Voices\\\\Tokens\\\\TTS_MS_ZH-CN_HUIHUI_11.0")\n' +
      'engine.save_to_file("' + text + '", r"' + audioFile.replace(/\\/g, '\\\\') + '")\n' +
      'engine.runAndWait()\n';

    try {
      execSync('python -c "' + pyScript.replace(/"/g, '\\"') + '"', { stdio: 'pipe' });
      audioFiles.push({ file: audioFile, duration: dur, text: text, startTime: totalDuration });
      totalDuration += dur;
    } catch(e) {
      // If TTS fails for one segment, skip
      console.log('  Segment ' + i + ' TTS failed, skipping');
    }
  }

  if (audioFiles.length === 0) {
    console.log('TTS failed entirely');
    return;
  }
  console.log('  Voice segments: ' + audioFiles.length);
  console.log('  Total duration: ' + totalDuration + 's\n');

  // ═══ Step 2: Concatenate audio segments ═══
  console.log('[2/4] 合并音频...');
  const concatFile = path.join(OUT_DIR, videoName + '_concat.txt');
  const concatContent = audioFiles.map(f => 'file \'' + f.file.replace(/\\/g, '/') + '\'').join('\n');
  fs.writeFileSync(concatFile, concatContent);
  const mergedAudio = path.join(OUT_DIR, videoName + '_audio.wav');
  run('"' + FFMPEG + '" -f concat -safe 0 -i "' + concatFile + '" -c copy -y "' + mergedAudio + '"', 'Merge audio');

  // ═══ Step 3: Generate subtitle file ═══
  console.log('[3/4] 生成字幕...');
  const srtFile = path.join(OUT_DIR, videoName + '.srt');
  let srtContent = '';
  let time = 0;
  for (let i = 0; i < audioFiles.length; i++) {
    const seg = audioFiles[i];
    const startH = String(Math.floor(time / 3600)).padStart(2, '0');
    const startM = String(Math.floor((time % 3600) / 60)).padStart(2, '0');
    const startS = String(Math.floor(time % 60)).padStart(2, '0');
    time += seg.duration;
    const endH = String(Math.floor(time / 3600)).padStart(2, '0');
    const endM = String(Math.floor((time % 3600) / 60)).padStart(2, '0');
    const endS = String(Math.floor(time % 60)).padStart(2, '0');

    srtContent += (i + 1) + '\n';
    srtContent += startH + ':' + startM + ':' + startS + ',000 --> ' + endH + ':' + endM + ':' + endS + ',000\n';
    srtContent += seg.text + '\n\n';
  }
  fs.writeFileSync(srtFile, srtContent, 'utf-8');

  // ═══ Step 4: Create video with subtitles ═══
  console.log('[4/4] 合成视频...');
  const finalVideo = path.join(OUT_DIR, videoName + '_final.mp4');

  // Create a simple gradient background + subtitles
  const subtitleFilter = 'subtitles=' + srtFile.replace(/\\/g, '/').replace(':', '\\\\:')
    + ':force_style=\'FontSize=' + FONT_SIZE + ',PrimaryColour=&HFFFFFF&,BackColour=&H80000000&,Outline=1,Shadow=1,Alignment=2,MarginV=50\'';

  // Generate video with colored background + audio + subtitles
  const cmd = '"' + FFMPEG + '" ' +
    '-f lavfi -i color=c=' + BG_COLOR + ':s=' + VIDEO_WIDTH + 'x' + VIDEO_HEIGHT + ':d=' + totalDuration + ' ' +
    '-i "' + mergedAudio + '" ' +
    '-vf "' + subtitleFilter + ',drawtext=text=' + TITLE.replace(/:/g, '\\\\:') + ':fontcolor=0xc9a96e:fontsize=36:x=(w-text_w)/2:y=80:fontfile=/Windows/Fonts/simhei.ttf" ' +
    '-c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k ' +
    '-shortest -y "' + finalVideo + '"';

  run(cmd, 'Render video');

  console.log('\n' + '='.repeat(50));
  console.log('DONE!');
  console.log('Video: ' + finalVideo);
  console.log('Audio: ' + mergedAudio);
  console.log('Subtitles: ' + srtFile);
  console.log('Duration: ' + totalDuration + 's');
  console.log('='.repeat(50));
}

main().catch(e => console.error(e.message));
