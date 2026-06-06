import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { VIDEO_CONFIG } from './video-config';

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const MUSIC_DIR = path.join(ASSETS_DIR, 'music');

function getBackgroundClip(): string {
  const files = fs.readdirSync(ASSETS_DIR).filter(f => /\.(mp4|mov|mkv)$/i.test(f));
  if (files.length === 0) {
    throw new Error(`No background video found in assets/. Download a clip and put it there.`);
  }
  return path.join(ASSETS_DIR, files[Math.floor(Math.random() * files.length)]);
}

function getMusicTrack(): string | null {
  if (!fs.existsSync(MUSIC_DIR)) return null;
  const files = fs.readdirSync(MUSIC_DIR).filter(f => /\.(mp3|m4a|wav|ogg)$/i.test(f));
  if (files.length === 0) return null;
  return path.join(MUSIC_DIR, files[Math.floor(Math.random() * files.length)]);
}

function getAudioDuration(audioPath: string): number {
  const result = spawnSync('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_streams',
    audioPath,
  ], { encoding: 'utf-8' });

  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`ffprobe failed: ${result.stderr}`);

  const data = JSON.parse(result.stdout);
  const audioStream = data.streams?.find((s: any) => s.codec_type === 'audio');
  if (!audioStream?.duration) throw new Error('Could not determine audio duration');

  return parseFloat(audioStream.duration);
}

// FFmpeg subtitles filter needs forward slashes and escaped drive colon on Windows.
function toFfmpegPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
}

export async function composeVideo(
  audioPath: string,
  assPath: string,
  outputPath: string
): Promise<void> {
  const bgClip = getBackgroundClip();
  const musicTrack = getMusicTrack();
  const duration = getAudioDuration(audioPath);
  console.log(`[composer] Audio duration: ${duration.toFixed(2)}s`);
  if (musicTrack) console.log(`[composer] Music: ${path.basename(musicTrack)}`);

  const { width, height, crf, preset } = VIDEO_CONFIG.output;
  const { volume, fadeIn, fadeOut } = VIDEO_CONFIG.music;

  const videoFilter = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    `subtitles='${toFfmpegPath(assPath)}'`,
  ].join(',');

  const inputs = [
    '-stream_loop', '-1', '-i', bgClip,  // 0: video
    '-i', audioPath,                      // 1: TTS voice
  ];

  let audioFilter: string;

  if (musicTrack) {
    inputs.push('-stream_loop', '-1', '-i', musicTrack); // 2: music (looped)

    // voice stays at full volume; music gets ducked + fade in/out
    audioFilter = [
      `[1:a]volume=1.0[voice]`,
      `[2:a]volume=${volume},afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${Math.max(0, duration - fadeOut)}:d=${fadeOut}[music]`,
      `[voice][music]amix=inputs=2:duration=first:dropout_transition=0[aout]`,
    ].join(';');
  } else {
    audioFilter = `[1:a]volume=1.0[aout]`;
  }

  console.log(`[composer] Running FFmpeg...`);
  const result = spawnSync('ffmpeg', [
    '-y',
    ...inputs,
    '-map', '0:v',
    '-filter_complex', audioFilter,
    '-map', '[aout]',
    '-vf', videoFilter,
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', String(crf),
    '-c:a', 'aac',
    '-b:a', '128k',
    '-shortest',
    '-movflags', '+faststart',
    outputPath,
  ], { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });

  if (result.status !== 0) {
    throw new Error(`FFmpeg failed:\n${result.stderr}`);
  }

  console.log(`[composer] Video written to ${outputPath}`);
}
