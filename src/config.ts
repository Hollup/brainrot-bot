export function getBrainrotConfig(script: string) {
  return {
    webhookUrl: process.env.REVID_WEBHOOK_URL ?? '',
    workflow: 'script-to-video',
    source: { text: script },
    media: {
      type: 'moving-image',
      density: 'medium',
      animation: 'dynamic',
      imageModel: 'cheap',
      videoModel: 'base',
      backgroundVideo: {
        type: 'video',
        url: 'https://cdn.revid.ai/subway_surfers/china_surfer.mp4',
        urlLowRes: 'https://cdn.revid.ai/subway_surfers/china_surfer_low.mp4',
        imagePreview: 'https://cdn.revid.ai/subway_surfers/china_surfer_poster.webp',
        noReencode: true,
      },
    },
    voice: {
      enabled: true,
      voiceId: 'nPczCjzI2devNBz1zQrb',
      speed: 1.3,
      useLegacyModel: false,
    },
    captions: {
      enabled: true,
      preset: 'Wrap 1',
      position: 'middle',
    },
    metadata: null,
    aspectRatio: '9 / 16',
  } as const;
}
