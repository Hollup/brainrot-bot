import OpenAI from 'openai';
import fs from 'fs';
import { VIDEO_CONFIG } from './video-config';

export async function generateTTS(script: string, outputPath: string): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not set');

  const openai = new OpenAI({ apiKey });
  const { model, voice, speed } = VIDEO_CONFIG.tts;

  const response = await openai.audio.speech.create({
    model,
    voice,
    input: script,
    speed,
    response_format: 'mp3',
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(outputPath, buffer);
  console.log(`[tts] Audio written (${buffer.length} bytes) — model=${model} voice=${voice} speed=${speed}`);
}
