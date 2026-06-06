import path from 'path';
import fs from 'fs';
import { generateTTS } from './tts';
import { generateASS } from './captions';
import { composeVideo } from './composer';

const TMP_DIR = path.join(__dirname, '..', 'tmp');

export async function renderVideo(script: string, outputPath: string): Promise<string> {
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const audioPath = path.join(TMP_DIR, 'tts.mp3');
  const assPath = path.join(TMP_DIR, 'captions.ass');

  console.log('[renderer] Generating TTS audio...');
  await generateTTS(script, audioPath);

  console.log('[renderer] Getting word timestamps (Whisper)...');
  await generateASS(audioPath, assPath);

  console.log('[renderer] Compositing video...');
  await composeVideo(audioPath, assPath, outputPath);

  fs.unlinkSync(audioPath);

  return outputPath;
}
