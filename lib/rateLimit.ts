import {
  RateLimiterMemory,
  RateLimiterMongo,
  type RateLimiterRes,
} from 'rate-limiter-flexible';
import { getMongoClient } from './mongodb';

const EXTRACT_POINTS_PER_MINUTE = 10;
const SEND_POINTS_PER_MINUTE = 5;
const EMAIL_CHECK_POINTS_PER_MINUTE = 12;
const REPLY_LINK_POINTS_PER_MINUTE = 25;
const MEDIA_INGEST_POINTS_PER_MINUTE = 10;
const DURATION_SECONDS = 60;

const extractMemoryLimiter = new RateLimiterMemory({
  keyPrefix: 'briefready_extract_mem',
  points: EXTRACT_POINTS_PER_MINUTE,
  duration: DURATION_SECONDS,
});

const sendMemoryLimiter = new RateLimiterMemory({
  keyPrefix: 'briefready_send_mem',
  points: SEND_POINTS_PER_MINUTE,
  duration: DURATION_SECONDS,
});

const emailCheckMemoryLimiter = new RateLimiterMemory({
  keyPrefix: 'briefready_email_check_mem',
  points: EMAIL_CHECK_POINTS_PER_MINUTE,
  duration: DURATION_SECONDS,
});

const replyLinkMemoryLimiter = new RateLimiterMemory({
  keyPrefix: 'briefready_reply_link_mem',
  points: REPLY_LINK_POINTS_PER_MINUTE,
  duration: DURATION_SECONDS,
});

const mediaIngestMemoryLimiter = new RateLimiterMemory({
  keyPrefix: 'briefready_media_ingest_mem',
  points: MEDIA_INGEST_POINTS_PER_MINUTE,
  duration: DURATION_SECONDS,
});

let extractMongoLimiter: RateLimiterMongo | null = null;
let sendMongoLimiter: RateLimiterMongo | null = null;
let emailCheckMongoLimiter: RateLimiterMongo | null = null;
let replyLinkMongoLimiter: RateLimiterMongo | null = null;
let mediaIngestMongoLimiter: RateLimiterMongo | null = null;
let mongoInitAttempted = false;

async function ensureMongoLimiters(): Promise<void> {
  if (mongoInitAttempted) return;
  mongoInitAttempted = true;
  const client = await getMongoClient();
  if (!client) return;

  extractMongoLimiter = new RateLimiterMongo({
    storeClient: client,
    dbName: 'briefready_ops',
    tableName: 'rate_limit_buckets',
    keyPrefix: 'extract_ip',
    points: EXTRACT_POINTS_PER_MINUTE,
    duration: DURATION_SECONDS,
    inMemoryBlockOnConsumed: EXTRACT_POINTS_PER_MINUTE,
    inMemoryBlockDuration: DURATION_SECONDS,
  });

  sendMongoLimiter = new RateLimiterMongo({
    storeClient: client,
    dbName: 'briefready_ops',
    tableName: 'rate_limit_buckets',
    keyPrefix: 'send_ip',
    points: SEND_POINTS_PER_MINUTE,
    duration: DURATION_SECONDS,
    inMemoryBlockOnConsumed: SEND_POINTS_PER_MINUTE,
    inMemoryBlockDuration: DURATION_SECONDS,
  });

  emailCheckMongoLimiter = new RateLimiterMongo({
    storeClient: client,
    dbName: 'briefready_ops',
    tableName: 'rate_limit_buckets',
    keyPrefix: 'email_check_ip',
    points: EMAIL_CHECK_POINTS_PER_MINUTE,
    duration: DURATION_SECONDS,
    inMemoryBlockOnConsumed: EMAIL_CHECK_POINTS_PER_MINUTE,
    inMemoryBlockDuration: DURATION_SECONDS,
  });

  replyLinkMongoLimiter = new RateLimiterMongo({
    storeClient: client,
    dbName: 'briefready_ops',
    tableName: 'rate_limit_buckets',
    keyPrefix: 'reply_link_ip',
    points: REPLY_LINK_POINTS_PER_MINUTE,
    duration: DURATION_SECONDS,
    inMemoryBlockOnConsumed: REPLY_LINK_POINTS_PER_MINUTE,
    inMemoryBlockDuration: DURATION_SECONDS,
  });

  mediaIngestMongoLimiter = new RateLimiterMongo({
    storeClient: client,
    dbName: 'briefready_ops',
    tableName: 'rate_limit_buckets',
    keyPrefix: 'media_ingest_ip',
    points: MEDIA_INGEST_POINTS_PER_MINUTE,
    duration: DURATION_SECONDS,
    inMemoryBlockOnConsumed: MEDIA_INGEST_POINTS_PER_MINUTE,
    inMemoryBlockDuration: DURATION_SECONDS,
  });
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSec: number;
  remainingPoints: number;
}

async function consumeWithFallback(
  primary: RateLimiterMongo | null,
  fallback: RateLimiterMemory,
  ipAddress: string
): Promise<RateLimitCheckResult> {
  const key = (ipAddress || 'unknown').slice(0, 128);
  const limiter = primary ?? fallback;

  try {
    const res = await limiter.consume(key, 1);
    return {
      allowed: true,
      retryAfterSec: 0,
      remainingPoints: res.remainingPoints,
    };
  } catch (err) {
    const rej = err as RateLimiterRes;
    if (rej && typeof rej.msBeforeNext === 'number') {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(rej.msBeforeNext / 1000)),
        remainingPoints: 0,
      };
    }
    try {
      const res = await fallback.consume(key, 1);
      return {
        allowed: true,
        retryAfterSec: 0,
        remainingPoints: res.remainingPoints,
      };
    } catch (memErr) {
      const memRej = memErr as RateLimiterRes;
      return {
        allowed: false,
        retryAfterSec: Math.max(
          1,
          Math.ceil((memRej?.msBeforeNext ?? 60000) / 1000)
        ),
        remainingPoints: 0,
      };
    }
  }
}

export async function consumeExtractRateLimit(
  ipAddress: string
): Promise<RateLimitCheckResult> {
  await ensureMongoLimiters();
  return consumeWithFallback(extractMongoLimiter, extractMemoryLimiter, ipAddress);
}

export async function consumeSendRateLimit(
  ipAddress: string
): Promise<RateLimitCheckResult> {
  await ensureMongoLimiters();
  return consumeWithFallback(sendMongoLimiter, sendMemoryLimiter, ipAddress);
}

export async function consumeEmailCheckRateLimit(
  ipAddress: string
): Promise<RateLimitCheckResult> {
  await ensureMongoLimiters();
  return consumeWithFallback(
    emailCheckMongoLimiter,
    emailCheckMemoryLimiter,
    ipAddress
  );
}

export async function consumeReplyLinkRateLimit(
  ipAddress: string
): Promise<RateLimitCheckResult> {
  await ensureMongoLimiters();
  return consumeWithFallback(
    replyLinkMongoLimiter,
    replyLinkMemoryLimiter,
    ipAddress
  );
}

export async function consumeMediaIngestRateLimit(
  ipAddress: string
): Promise<RateLimitCheckResult> {
  await ensureMongoLimiters();
  return consumeWithFallback(
    mediaIngestMongoLimiter,
    mediaIngestMemoryLimiter,
    ipAddress
  );
}
