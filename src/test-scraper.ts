import 'dotenv/config';
import { TwitterApi } from 'twitter-api-v2';
import { scrapeArticle } from './scraper';
import { sanitizeForOpenAI } from './scriptgen';

// Known X Article tweet — kirillk_web3, contains an article link
const TWEET_ID = process.argv[2] || '2037192322660655132';

async function main() {
  const client = new TwitterApi({
    appKey: process.env.X_API_KEY!,
    appSecret: process.env.X_API_SECRET!,
    accessToken: process.env.X_API_ACCESS_TOKEN!,
    accessSecret: process.env.X_API_ACCESS_SECRET!,
  });

  console.log(`[test-scraper] Fetching tweet ${TWEET_ID}\n`);

  const text = await scrapeArticle(client, TWEET_ID);

  if (!text) {
    console.log('\n[test-scraper] FAILED — scrapeArticle returned null');
    return;
  }

  console.log(`\n[test-scraper] Raw article — ${text.length} chars\n`);

  const cleaned = sanitizeForOpenAI(text);
  console.log(`\n========================================`);
  console.log(`[test-scraper] Sanitized — ${cleaned.length} chars (will be sent to OpenAI)\n`);
  console.log(cleaned);
}

main().catch((err) => {
  console.error('[test-scraper] Error:', err.message);
  if (err.data) console.error('[test-scraper] Error body:', JSON.stringify(err.data, null, 2));
  process.exit(1);
});
