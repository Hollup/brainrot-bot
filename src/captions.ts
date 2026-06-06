/**
 * Generates an ASS subtitle file with word-level karaoke highlighting.
 * Uses OpenAI Whisper to get per-word timestamps from the TTS audio,
 * then writes ASS dialogue lines with \kf tags so each word sweeps
 * to the highlight color exactly as it's spoken.
 *
 * Features:
 * - Punctuation splits: words ending in . ! ? force a new chunk
 * - Size scaling: words held longer than average render bigger
 */

import OpenAI from 'openai';
import fs from 'fs';
import { VIDEO_CONFIG } from './video-config';

interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

// ASS time format: H:MM:SS.cc
function toAssTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.round((sec % 1) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function buildAssHeader(): string {
  const c = VIDEO_CONFIG.captions;
  const alignment = c.position === 'bottom' ? 2 : 5;
  const bold = c.bold ? -1 : 0;

  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${VIDEO_CONFIG.output.width}
PlayResY: ${VIDEO_CONFIG.output.height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${c.font},${c.fontSize},${c.highlightColor},${c.baseColor},${c.outlineColor},&H80000000,${bold},0,0,0,100,100,0,0,1,${c.outline},${c.shadow},${alignment},40,40,${c.marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
}

function buildDialogueLine(
  words: WordTimestamp[],
  holdUntil?: number
): string {
  const start = toAssTime(words[0].start);
  const end = toAssTime(holdUntil ?? words[words.length - 1].end + 0.1);

  const text = words.map(w => {
    const durationCs = Math.max(1, Math.round((w.end - w.start) * 100));
    return `{\\kf${durationCs}}${w.word}`;
  }).join(' ');

  return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
}

async function getWordTimestamps(audioPath: string): Promise<WordTimestamp[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not set');

  const openai = new OpenAI({ apiKey });

  const transcription = await openai.audio.transcriptions.create({
    file: fs.createReadStream(audioPath),
    model: 'whisper-1',
    response_format: 'verbose_json',
    timestamp_granularities: ['word'],
  } as any);

  const words = (transcription as any).words as Array<{
    word: string;
    start: number;
    end: number;
  }>;

  if (!words?.length) throw new Error('[captions] Whisper returned no word timestamps');

  console.log(`[captions] Whisper returned ${words.length} word timestamps`);
  return words;
}

const PAUSE_THRESHOLD_SEC = 0.35;
const PUNCTUATION_RE = /[.!?]$/;

function chunkWords(words: WordTimestamp[]): WordTimestamp[][] {
  const maxWords = VIDEO_CONFIG.captions.maxWordsPerLine;
  const chunks: WordTimestamp[][] = [];
  let current: WordTimestamp[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = words[i - 1];

    const pauseBefore = prev ? (w.start - prev.end) > PAUSE_THRESHOLD_SEC : false;
    const chunkFull = current.length >= maxWords;
    // split AFTER a word that ends with sentence punctuation
    const prevEndsSentence = prev ? PUNCTUATION_RE.test(prev.word) : false;

    if ((pauseBefore || chunkFull || prevEndsSentence) && current.length > 0) {
      chunks.push(current);
      current = [];
    }

    current.push(w);
  }

  if (current.length > 0) chunks.push(current);
  return chunks;
}

export async function generateASS(audioPath: string, outputPath: string): Promise<void> {
  const words = await getWordTimestamps(audioPath);

  const chunks = chunkWords(words);
  const lines = chunks.map((chunk, i) => {
    const nextStart = chunks[i + 1]?.[0].start;
    return buildDialogueLine(chunk, nextStart);
  });

  const ass = buildAssHeader() + lines.join('\n') + '\n';
  fs.writeFileSync(outputPath, ass, 'utf-8');
  console.log(`[captions] ASS file written (${chunks.length} lines)`);
}
