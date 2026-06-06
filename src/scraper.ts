import { TwitterApi } from 'twitter-api-v2';

// Regular tweets cap at 280 chars; anything longer is long-form ("Article").
const LONG_FORM_MIN_CHARS = 300;

/**
 * Attempts to extract long-form article text from a tweet.
 *
 * X Articles live at /username/status/{id} (same URL shape as a regular tweet).
 * The body is exposed by the API via the `note_tweet` field.
 *
 * Strategy:
 *   A) note_tweet.text — the canonical long-form body
 *   B) tweet.text if it's clearly above the 280-char regular-tweet cap
 *
 * Returns null if the tweet looks like a normal short tweet (not an article).
 */
export async function scrapeArticle(
  client: TwitterApi,
  tweetId: string
): Promise<string | null> {
  const res = await client.v2.singleTweet(tweetId, {
    'tweet.fields': ['note_tweet', 'entities', 'article'] as any,
    expansions: ['referenced_tweets.id'],
  });

  const tweet = res.data as any;

  // X Articles: full body lives at tweet.article.plain_text, with title alongside.
  if (tweet.article?.plain_text) {
    const title = tweet.article.title || '';
    const body = tweet.article.plain_text;
    const full = title ? `${title}\n\n${body}` : body;
    console.log(`[scraper] Got X Article "${title}" (${full.length} chars)`);
    return full;
  }

  // Long-form tweets (>280 chars) expose the full text via note_tweet.
  if (tweet.note_tweet?.text) {
    console.log(`[scraper] Got note_tweet (${tweet.note_tweet.text.length} chars)`);
    return tweet.note_tweet.text;
  }

  // Last resort: a tweet whose own text is unusually long.
  if (tweet.text && tweet.text.length >= LONG_FORM_MIN_CHARS) {
    console.log(`[scraper] Using tweet.text (${tweet.text.length} chars)`);
    return tweet.text;
  }

  console.log(
    `[scraper] No long-form content for ${tweetId} (textLen=${tweet.text?.length}, hasArticle=${!!tweet.article}, hasNoteTweet=${!!tweet.note_tweet})`
  );
  return null;
}

/**
 * Given a mention tweet, find the parent tweet ID it's replying to.
 * Returns null if this mention is not a reply.
 */
export function getParentTweetId(
  referencedTweets?: { type: string; id: string }[]
): string | null {
  if (!referencedTweets) return null;
  const parent = referencedTweets.find((r) => r.type === 'replied_to');
  return parent?.id ?? null;
}

/**
 * Check if a tweet contains an X Article link.
 * Matches both x.com and twitter.com variants and checks all URL fields.
 */
export function hasArticleLink(entities?: {
  urls?: { expanded_url?: string; display_url?: string; unwound_url?: string }[];
}): boolean {
  if (!entities?.urls) return false;
  return entities.urls.some((u) => {
    const candidates = [u.expanded_url, u.display_url, u.unwound_url].filter(
      Boolean
    ) as string[];
    return candidates.some((url) => /\/i\/article\//.test(url));
  });
}
