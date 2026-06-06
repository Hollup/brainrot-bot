import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { generateTTS } from './tts';
import { VIDEO_CONFIG } from './video-config';

async function main() {
  const scriptPath = path.join(__dirname, 'test-script.txt');
  const script = fs.readFileSync(scriptPath, 'utf-8').trim();

  const { voice, model, speed } = VIDEO_CONFIG.tts;
  console.log(`[voice-test] voice=${voice} model=${model} speed=${speed}`);

  const outPath = path.join(__dirname, '..', 'voice-test.mp3');
  await generateTTS(script, outPath);
  console.log(`[voice-test] Saved to voice-test.mp3 — open it and listen`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
