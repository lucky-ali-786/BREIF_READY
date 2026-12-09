import { getMongoClient } from './mongodb';
import { normalizeAndValidatePhone } from './phone';

export interface WhatsAppThreadMessage {
  phone: string;
  direction: 'inbound' | 'outbound';
  body: string;
  messageId: string;
  senderName?: string;
  timestamp: number;
  createdAt: Date;
}

const TTL_SECONDS = 86400;
const TTL_MS = TTL_SECONDS * 1000;
const DB_NAME = 'briefready_ops';
const COLLECTION_NAME = 'whatsapp_threads';

const globalForWhatsAppStore = globalThis as unknown as {
  __briefreadyWhatsAppMemoryStore?: Map<string, WhatsAppThreadMessage[]>;
  __briefreadyWhatsAppIndexReady?: Promise<void> | null;
};

function getMemoryStore(): Map<string, WhatsAppThreadMessage[]> {
  if (!globalForWhatsAppStore.__briefreadyWhatsAppMemoryStore) {
    globalForWhatsAppStore.__briefreadyWhatsAppMemoryStore = new Map();
  }
  return globalForWhatsAppStore.__briefreadyWhatsAppMemoryStore;
}

function pruneExpiredInMemory(phone: string): WhatsAppThreadMessage[] {
  const store = getMemoryStore();
  const list = store.get(phone);
  if (!list) return [];
  const cutoff = Date.now() - TTL_MS;
  const fresh = list.filter((m) => m.createdAt.getTime() > cutoff);
  if (fresh.length === 0) {
    store.delete(phone);
  } else if (fresh.length !== list.length) {
    store.set(phone, fresh);
  }
  return fresh;
}

async function getThreadsCollection() {
  const client = await getMongoClient();
  if (!client) return null;

  const collection = client
    .db(DB_NAME)
    .collection<WhatsAppThreadMessage>(COLLECTION_NAME);

  if (!globalForWhatsAppStore.__briefreadyWhatsAppIndexReady) {
    globalForWhatsAppStore.__briefreadyWhatsAppIndexReady = Promise.all([
      collection.createIndex(
        { createdAt: 1 },
        { expireAfterSeconds: TTL_SECONDS, background: true }
      ),
      collection.createIndex({ phone: 1, timestamp: 1 }, { background: true }),
    ])
      .then(() => undefined)
      .catch(() => {
        globalForWhatsAppStore.__briefreadyWhatsAppIndexReady = null;
      });
  }

  await globalForWhatsAppStore.__briefreadyWhatsAppIndexReady;
  return collection;
}

export async function saveWhatsAppMessage(
  input: Omit<WhatsAppThreadMessage, 'createdAt'> & { createdAt?: Date }
): Promise<WhatsAppThreadMessage | null> {
  const normalizedPhone = normalizeAndValidatePhone(input.phone);
  if (!normalizedPhone) return null;

  const trimmedBody = input.body.trim().slice(0, 4000);
  if (!trimmedBody) return null;

  const record: WhatsAppThreadMessage = {
    phone: normalizedPhone,
    direction: input.direction,
    body: trimmedBody,
    messageId:
      input.messageId?.trim().slice(0, 180) ||
      `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    senderName: input.senderName?.trim().slice(0, 120) || undefined,
    timestamp: Number.isFinite(input.timestamp) ? input.timestamp : Date.now(),
    createdAt: input.createdAt ?? new Date(),
  };

  try {
    const col = await getThreadsCollection();
    if (col) {
      await col.insertOne(record);
      return record;
    }
  } catch {
  }

  const store = getMemoryStore();
  const existing = pruneExpiredInMemory(normalizedPhone);
  if (!existing.some((m) => m.messageId === record.messageId)) {
    existing.push(record);
    existing.sort((a, b) => a.timestamp - b.timestamp);
    const capped = existing.length > 200 ? existing.slice(-200) : existing;
    store.set(normalizedPhone, capped);
  }
  return record;
}

export async function getWhatsAppMessages(
  rawPhone: string,
  limit = 25
): Promise<WhatsAppThreadMessage[]> {
  const normalizedPhone = normalizeAndValidatePhone(rawPhone);
  if (!normalizedPhone) return [];

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit || 25)));

  try {
    const col = await getThreadsCollection();
    if (col) {
      const docs = await col
        .find({ phone: normalizedPhone })
        .sort({ timestamp: -1 })
        .limit(safeLimit)
        .toArray();
      return docs.reverse().map((d) => ({
        phone: d.phone,
        direction: d.direction,
        body: d.body,
        messageId: d.messageId,
        senderName: d.senderName,
        timestamp: d.timestamp,
        createdAt: d.createdAt instanceof Date ? d.createdAt : new Date(d.createdAt),
      }));
    }
  } catch {
  }

  const list = pruneExpiredInMemory(normalizedPhone);
  return list.slice(-safeLimit);
}

export async function pollInboundWhatsAppMessages(
  rawPhone: string,
  sinceMs: number
): Promise<WhatsAppThreadMessage[]> {
  const normalizedPhone = normalizeAndValidatePhone(rawPhone);
  if (!normalizedPhone) return [];

  const safeSince = Number.isFinite(sinceMs) && sinceMs > 0 ? sinceMs : 0;

  try {
    const col = await getThreadsCollection();
    if (col) {
      const docs = await col
        .find({
          phone: normalizedPhone,
          direction: 'inbound',
          timestamp: { $gt: safeSince },
        })
        .sort({ timestamp: 1 })
        .limit(50)
        .toArray();
      return docs.map((d) => ({
        phone: d.phone,
        direction: d.direction,
        body: d.body,
        messageId: d.messageId,
        senderName: d.senderName,
        timestamp: d.timestamp,
        createdAt: d.createdAt instanceof Date ? d.createdAt : new Date(d.createdAt),
      }));
    }
  } catch {
  }

  const list = pruneExpiredInMemory(normalizedPhone);
  return list
    .filter((m) => m.direction === 'inbound' && m.timestamp > safeSince)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function clearInMemoryWhatsAppStore(): void {
  getMemoryStore().clear();
}
