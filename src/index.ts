import 'dotenv/config';
import { processMentions } from './bot';
import { getDb, getMeta, setMeta } from './db';

const POLL_INTERVAL_MS =
  parseInt(process.env.POLL_INTERVAL_SECONDS ?? '120', 10) * 1000;
const BOT_ENABLED =
  (process.env.BOT_ENABLED ?? 'true').toLowerCase() !== 'false';
const DRY_RUN = process.env.DRY_RUN === 'true';

async function main() {
  console.log('[index] Brainrot bot starting...');
  console.log(
    `[index] enabled=${BOT_ENABLED} pollInterval=${POLL_INTERVAL_MS / 1000}s dryRun=${DRY_RUN}`
  );

  getDb();

  let lastMentionId: string | null = getMeta('last_mention_id');
  if (lastMentionId) {
    console.log(`[index] Resuming from mention ${lastMentionId}`);
  }

  const tick = async () => {
    if (!BOT_ENABLED) {
      console.log('[index] BOT_ENABLED=false — skipping poll');
      return;
    }
    try {
      const newId = await processMentions(lastMentionId);
      if (newId && newId !== lastMentionId) {
        lastMentionId = newId;
        setMeta('last_mention_id', newId);
      }
    } catch (err: any) {
      console.error('[index] Poll error:', err.message);
      if (err.data) console.error('[index] Error body:', JSON.stringify(err.data));
    }
  };

  await tick();
  const interval = setInterval(tick, POLL_INTERVAL_MS);

  const shutdown = () => {
    console.log('[index] Shutting down...');
    clearInterval(interval);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[index] Fatal:', err.message);
  process.exit(1);
});
