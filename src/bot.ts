import { TwitterApi } from 'twitter-api-v2';
import path from 'path';
import fs from 'fs';
import { scrapeArticle, getParentTweetId } from './scraper';
import { generateScript } from './scriptgen';
import { renderVideo } from './renderer';
import {
  hasMention,
  saveMention,
  getDailyCount,
  incrementDailyCount,
  getParentReply,
  saveParentReply,
} from './db';

const BOT_USERNAME = process.env.BOT_USERNAME ?? 'slopmaxxx';

// X blocks duplicate replies, so each canned message has multiple variants we rotate through.
const NO_ARTICLE_REPLIES = [
  "I only work with X Articles for now — try asking Grok for regular tweets 😏",
  "Sorry, this one's not an X Article! I only do articles for now — Grok's better for regular tweets 😏",
  "Need an actual X Article for this one. Regular tweets? That's a Grok job 😏",
  "No article here — I only brainrot X Articles. Try Grok for the rest 😏",
  "This one's not an Article. Drop me on an X Article and I'll cook 😏",
];

const DAILY_CAP_REPLIES = [
  "I've hit my daily limit — try again tomorrow! 🧠",
  "Daily cap reached 🧠 catch me tomorrow!",
  "Out of brainrot for today 🧠 back tomorrow!",
  "Maxed out for the day 🧠 try again tomorrow!",
];

// Used when someone tags the bot on a parent we've already brainrotted.
const ALREADY_DONE_REPLIES = [
  "already cooked this one 🧠",
  "already brainrotted this article 🧠",
  "this one's been done already 🧠 here you go",
  "already on it 🧠 here's the original",
  "got this article earlier 🧠",
];

function pickReply(variants: string[], seed: string): string {
  // Hash the mention ID to a stable index so retries pick the same variant.
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return variants[Math.abs(h) % variants.length];
}

const OUTPUT_DIR = path.join(__dirname, '..', 'tmp');

const DRY_RUN = process.env.DRY_RUN === 'true';

function makeClient(): TwitterApi {
  return new TwitterApi({
    appKey: process.env.X_API_KEY!,
    appSecret: process.env.X_API_SECRET!,
    accessToken: process.env.X_API_ACCESS_TOKEN!,
    accessSecret: process.env.X_API_ACCESS_SECRET!,
  });
}

export async function processMentions(lastMentionId: string | null): Promise<string | null> {
  const client = makeClient();
  const botUserId = process.env.BOT_USER_ID;
  if (!botUserId) throw new Error('BOT_USER_ID not set');

  const dailyCap = parseInt(process.env.DAILY_CAP ?? '0', 10);

  const params: Record<string, string> = {
    'tweet.fields': 'referenced_tweets,entities,author_id',
    expansions: 'referenced_tweets.id',
    max_results: '10',
  };
  if (lastMentionId) params.since_id = lastMentionId;

  const mentions = await client.v2.userMentionTimeline(botUserId, params);
  const tweets = mentions.data.data ?? [];

  if (tweets.length === 0) {
    console.log('[bot] No new mentions');
    return lastMentionId;
  }

  console.log(`[bot] ${tweets.length} new mention(s)`);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  let highestId = lastMentionId;

  for (const mention of tweets) {
    if (!highestId || BigInt(mention.id) > BigInt(highestId)) {
      highestId = mention.id;
    }

    if (hasMention(mention.id)) continue;
    saveMention(mention.id);

    console.log(`[bot] Processing mention ${mention.id}`);

    try {
      const parentId = getParentTweetId(mention.referenced_tweets as any);
      if (!parentId) {
        console.log(`[bot] Not a reply, skipping`);
        continue;
      }

      // Parent dedup: if we've already brainrotted this article, point to the original reply.
      const existingReplyId = getParentReply(parentId);
      if (existingReplyId) {
        console.log(`[bot] Parent ${parentId} already done as ${existingReplyId} — sending link reply`);
        const link = `https://x.com/${BOT_USERNAME}/status/${existingReplyId}`;
        const text = `${pickReply(ALREADY_DONE_REPLIES, mention.id)} ${link}`;
        await replyText(client, mention.id, text);
        continue;
      }

      if (dailyCap > 0 && getDailyCount() >= dailyCap) {
        console.log(`[bot] Daily cap reached, replying with limit message`);
        await replyText(client, mention.id, pickReply(DAILY_CAP_REPLIES, mention.id));
        continue;
      }

      const articleText = await scrapeArticle(client, parentId);
      if (!articleText) {
        console.log(`[bot] Parent ${parentId} has no usable long-form text`);
        await replyText(client, mention.id, pickReply(NO_ARTICLE_REPLIES, mention.id));
        continue;
      }

      console.log(`[bot] Article (${articleText.length} chars): ${articleText.slice(0, 200).replace(/\s+/g, ' ')}...`);

      console.log(`[bot] Generating script...`);
      const script = await generateScript(articleText);
      console.log(`[bot] Script: ${script}`);

      console.log(`[bot] Rendering video...`);
      const videoPath = path.join(OUTPUT_DIR, `${mention.id}.mp4`);
      await renderVideo(script, videoPath);

      if (DRY_RUN) {
        console.log(`[bot] DRY_RUN: skipping upload + reply for mention ${mention.id} (video at ${videoPath})`);
        incrementDailyCount();
        console.log(`[bot] Done for mention ${mention.id}`);
        continue;
      }

      console.log(`[bot] Uploading video to X...`);
      const mediaId = await client.v1.uploadMedia(videoPath, {
        mimeType: 'video/mp4',
        target: 'tweet',
      });

      const authorRes = await client.v2.user(mention.author_id!, { 'user.fields': ['username'] });
      const handle = authorRes.data.username;

      const replyRes = await client.v2.tweet({
        text: `@${handle} here's your brainrot 🧠`,
        reply: { in_reply_to_tweet_id: mention.id },
        media: { media_ids: [mediaId] },
      });

      saveParentReply(parentId, replyRes.data.id);
      incrementDailyCount();
      fs.unlinkSync(videoPath);

      console.log(`[bot] Done for mention ${mention.id} → reply ${replyRes.data.id}`);
    } catch (err: any) {
      console.error(`[bot] Error processing mention ${mention.id}:`, err.message);
    }
  }

  return highestId;
}

async function replyText(client: TwitterApi, inReplyToId: string, text: string) {
  if (DRY_RUN) {
    console.log(`[bot] DRY_RUN: would reply to ${inReplyToId}: ${text}`);
    return;
  }
  await client.v2.tweet({ text, reply: { in_reply_to_tweet_id: inReplyToId } });
  console.log(`[bot] Replied: ${text.slice(0, 60)}...`);
}
