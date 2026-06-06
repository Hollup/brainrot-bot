/**
 * Central config for all video settings.
 * Tweak this file to change the look and feel of the output.
 *
 * ASS colors are &HAABBGGRR (alpha, blue, green, red — reversed from hex RGB).
 * Alpha 00 = fully opaque. Examples:
 *   White  → &H00FFFFFF
 *   Yellow → &H0000FFFF
 *   Black  → &H00000000
 *   Grey   → &H00AAAAAA
 */

interface VideoConfig {
  tts: {
    model: 'tts-1' | 'tts-1-hd';
    voice: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
    speed: number;
  };
  captions: {
    font: string;
    fontSize: number;
    bold: boolean;
    maxWordsPerLine: number;
    position: 'bottom' | 'middle';
    marginV: number;
    highlightColor: string;
    baseColor: string;
    outlineColor: string;
    outline: number;
    shadow: number;
  };
  music: {
    volume: number;
    fadeIn: number;
    fadeOut: number;
  };
  output: {
    width: number;
    height: number;
    crf: number;
    preset: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow';
  };
}

export const VIDEO_CONFIG: VideoConfig = {
  tts: {
    model: 'tts-1-hd',
    voice: 'echo',  // alloy | echo | fable | onyx | nova | shimmer
    speed: 1.2,
  },

  captions: {
    font: 'Impact',
    fontSize: 62,
    bold: true,
    maxWordsPerLine: 3,
    position: 'bottom',  // bottom | middle
    marginV: 150,        // pixels from the edge

    highlightColor: '&H0000FFFF',  // yellow — word being spoken
    baseColor: '&H00FFFFFF',       // white — upcoming words
    outlineColor: '&H00000000',    // black outline
    outline: 5,
    shadow: 3,
  },

  music: {
    volume: 0.12,  // 0.0 = silent, 1.0 = same level as voice
    fadeIn: 0.1,
    fadeOut: 2.0,
  },

  output: {
    width: 720,
    height: 1280,
    crf: 28,       // 18 = near-lossless, 28 = smaller file
    preset: 'fast',
  },
};
