import { VAPID_PUBLIC_KEY, urlBase64ToUint8Array } from '../lib/vapidConfig';

export const MAILBOX_STORAGE_KEY = 'snshero_quest_mailbox_v1';
export const SUBSCRIBERS_STORAGE_KEY = 'snshero_quest_subscribers_v1';
export const BROADCASTS_STORAGE_KEY = 'snshero_admin_broadcasts_v1';
export const GSHEET_WEBHOOK_STORAGE_KEY = 'snshero_gsheet_webhook_url';
export const LOCAL_DEVICE_PUSH_TOKEN_KEY = 'snshero_local_push_token_v1';
export const HERO_PUSH_TOKEN_KEY = 'hero_push_token';
export const PUSH_SERVER_BROADCAST_URL = 'http://localhost:3001/api/push/broadcast';

export interface QuestMailItem {
  id: string;
  senderKo: string;
  senderEn: string;
  titleKo: string;
  titleEn: string;
  bodyKo: string;
  bodyEn: string;
  gold: number;
  hpPotions: number;
  mpPotions: number;
  createdAt: number;
  claimed: boolean;
  fromAdmin?: boolean;
}

export interface QuestSubscriberRecord {
  id: string;
  playerName: string;
  email: string;
  pushToken: string;
  pushPermission: NotificationPermission | 'unsupported';
  lang: 'ko' | 'en';
  updatedAt: number;
  sheetSynced: boolean;
}

export interface AdminBroadcastRecord {
  id: string;
  titleKo: string;
  titleEn: string;
  bodyKo: string;
  bodyEn: string;
  gold: number;
  hpPotions: number;
  mpPotions: number;
  channels: {
    inGameMail: boolean;
    googleSheetEmail: boolean;
    pushAlert: boolean;
  };
  recipientCount: number;
  sentAt: number;
}

const DEFAULT_SYSTEM_MAILS: Omit<QuestMailItem, 'claimed'>[] = [
  {
    id: 'sys_welcome_elwin',
    senderKo: '엘윈 마을 길드',
    senderEn: 'Elwin Village Guild',
    titleKo: '모험가 환영 지원금 도착!',
    titleEn: 'Adventurer Welcome Supplies!',
    bodyKo: '카단의 성진 여정을 응원합니다. 초기 장비 강화와 물약 보충에 활용하세요.',
    bodyEn: 'Thank you for embarking on Kadan’s Starlight Quest! Use these supplies in Elwin Village.',
    gold: 300,
    hpPotions: 3,
    mpPotions: 2,
    createdAt: 1765000000000,
  },
  {
    id: 'sys_arcade_ticket',
    senderKo: '실리아의 오락실',
    senderEn: "Silia's Arcade",
    titleKo: '엘윈 오락실 오픈 기념 보너스',
    titleEn: 'Elwin Arcade Grand Opening Gift',
    bodyKo: '슬롯 연습 · 라스트 워 · 슬라임 경주를 즐겨보세요! 시드 골드를 보내드립니다.',
    bodyEn: 'Try Slot Practice, Last War Survival & Slime Race in Elwin Arcade!',
    gold: 250,
    hpPotions: 1,
    mpPotions: 1,
    createdAt: 1765000100000,
  },
];

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getWebhookUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(GSHEET_WEBHOOK_STORAGE_KEY) || '';
}

export function setWebhookUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = url.trim();
  if (trimmed) {
    window.localStorage.setItem(GSHEET_WEBHOOK_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(GSHEET_WEBHOOK_STORAGE_KEY);
  }
}

export function loadBroadcasts(): AdminBroadcastRecord[] {
  const list = readJson<AdminBroadcastRecord[]>(BROADCASTS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function loadPlayerMailbox(): QuestMailItem[] {
  const claimedIds = new Set(readJson<{ claimedIds: string[] }>(MAILBOX_STORAGE_KEY, { claimedIds: [] }).claimedIds || []);
  const broadcasts = loadBroadcasts().filter((b) => b.channels?.inGameMail !== false);
  const broadcastMails: QuestMailItem[] = broadcasts.map((b) => ({
    id: `admin_${b.id}`,
    senderKo: '운영자 공지 (/admin)',
    senderEn: 'SNSHero Admin (/admin)',
    titleKo: b.titleKo || b.titleEn,
    titleEn: b.titleEn || b.titleKo,
    bodyKo: b.bodyKo || b.bodyEn,
    bodyEn: b.bodyEn || b.bodyKo,
    gold: Math.max(0, b.gold || 0),
    hpPotions: Math.max(0, b.hpPotions || 0),
    mpPotions: Math.max(0, b.mpPotions || 0),
    createdAt: b.sentAt,
    claimed: claimedIds.has(`admin_${b.id}`),
    fromAdmin: true,
  }));

  const baseMails: QuestMailItem[] = DEFAULT_SYSTEM_MAILS.map((m) => ({
    ...m,
    claimed: claimedIds.has(m.id),
  }));

  return [...broadcastMails, ...baseMails].sort((a, b) => b.createdAt - a.createdAt);
}

export function getUnclaimedMailCount(): number {
  return loadPlayerMailbox().filter((m) => !m.claimed).length;
}

export function claimMailReward(mailId: string): { gold: number; hpPotions: number; mpPotions: number } {
  const mails = loadPlayerMailbox();
  const target = mails.find((m) => m.id === mailId && !m.claimed);
  if (!target) return { gold: 0, hpPotions: 0, mpPotions: 0 };
  const stored = readJson<{ claimedIds: string[] }>(MAILBOX_STORAGE_KEY, { claimedIds: [] });
  const nextIds = Array.from(new Set([...(stored.claimedIds || []), target.id]));
  writeJson(MAILBOX_STORAGE_KEY, { claimedIds: nextIds });
  return { gold: target.gold, hpPotions: target.hpPotions, mpPotions: target.mpPotions };
}

export function claimAllMailRewards(): { count: number; gold: number; hpPotions: number; mpPotions: number } {
  const mails = loadPlayerMailbox().filter((m) => !m.claimed);
  if (mails.length === 0) return { count: 0, gold: 0, hpPotions: 0, mpPotions: 0 };
  const stored = readJson<{ claimedIds: string[] }>(MAILBOX_STORAGE_KEY, { claimedIds: [] });
  const nextIds = Array.from(new Set([...(stored.claimedIds || []), ...mails.map((m) => m.id)]));
  writeJson(MAILBOX_STORAGE_KEY, { claimedIds: nextIds });
  return mails.reduce(
    (acc, m) => ({
      count: acc.count + 1,
      gold: acc.gold + m.gold,
      hpPotions: acc.hpPotions + m.hpPotions,
      mpPotions: acc.mpPotions + m.mpPotions,
    }),
    { count: 0, gold: 0, hpPotions: 0, mpPotions: 0 },
  );
}

export function loadSubscribers(): QuestSubscriberRecord[] {
  const list = readJson<QuestSubscriberRecord[]>(SUBSCRIBERS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function upsertSubscriber(input: {
  playerName: string;
  email?: string;
  pushToken?: string;
  pushPermission?: NotificationPermission | 'unsupported';
  lang: 'ko' | 'en';
}): Promise<QuestSubscriberRecord> {
  const existing = loadSubscribers();
  const normEmail = (input.email || '').trim().toLowerCase();
  const token = (input.pushToken || '').trim();
  const matchIdx = existing.findIndex(
    (s) => (normEmail && s.email === normEmail) || (token && s.pushToken === token),
  );

  const prev = matchIdx >= 0 ? existing[matchIdx] : null;
  const webhookUrl = getWebhookUrl();
  let sheetSynced = false;

  const nextRec: QuestSubscriberRecord = {
    id: prev?.id || `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    playerName: input.playerName || prev?.playerName || 'Kadan',
    email: normEmail || prev?.email || '',
    pushToken: token || prev?.pushToken || '',
    pushPermission: input.pushPermission || prev?.pushPermission || 'default',
    lang: input.lang,
    updatedAt: Date.now(),
    sheetSynced: false,
  };

  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register_subscriber', subscriber: nextRec }),
      });
      sheetSynced = true;
    } catch {
      sheetSynced = false;
    }
  }
  nextRec.sheetSynced = sheetSynced;

  const updated =
    matchIdx >= 0
      ? existing.map((s, idx) => (idx === matchIdx ? nextRec : s))
      : [nextRec, ...existing];
  writeJson(SUBSCRIBERS_STORAGE_KEY, updated);
  return nextRec;
}

export function isRealVapidSubscriptionToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (!trimmed.startsWith('{')) return false;
  try {
    const parsed = JSON.parse(trimmed) as {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };
    return Boolean(
      parsed &&
        typeof parsed.endpoint === 'string' &&
        parsed.endpoint.startsWith('http') &&
        parsed.keys &&
        typeof parsed.keys.p256dh === 'string' &&
        parsed.keys.p256dh.length > 0 &&
        typeof parsed.keys.auth === 'string' &&
        parsed.keys.auth.length > 0,
    );
  } catch {
    return false;
  }
}

export function getStoredPushToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.localStorage.getItem(LOCAL_DEVICE_PUSH_TOKEN_KEY) ||
      window.localStorage.getItem(HERO_PUSH_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestPushTokenAndPermission(): Promise<{
  token: string;
  permission: NotificationPermission | 'unsupported';
  isVapid: boolean;
}> {
  if (typeof window === 'undefined') {
    return { token: '', permission: 'unsupported', isVapid: false };
  }
  let permission: NotificationPermission | 'unsupported' = 'unsupported';
  if ('Notification' in window) {
    try {
      permission = await window.Notification.requestPermission();
    } catch {
      permission = window.Notification.permission;
    }
  }

  let token = '';
  let isVapid = false;

  if (
    permission === 'granted' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    VAPID_PUBLIC_KEY
  ) {
    try {
      let reg = await navigator.serviceWorker.getRegistration('/');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
      }
      const readyReg = (await navigator.serviceWorker.ready) || reg;
      if (readyReg && readyReg.pushManager) {
        let sub = await readyReg.pushManager.getSubscription();
        if (!sub) {
          sub = await readyReg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
          });
        }
        if (sub) {
          const serialized = JSON.stringify(sub.toJSON());
          if (isRealVapidSubscriptionToken(serialized)) {
            token = serialized;
            isVapid = true;
          }
        }
      }
    } catch {
      // PushManager subscribe can fail in headless/private/offline environments; fall back cleanly.
    }
  }

  if (!token) {
    const existing = getStoredPushToken();
    if (existing) {
      token = existing;
      isVapid = isRealVapidSubscriptionToken(existing);
    } else {
      token = `webpush_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      isVapid = false;
    }
  }

  try {
    window.localStorage.setItem(LOCAL_DEVICE_PUSH_TOKEN_KEY, token);
    window.localStorage.setItem(HERO_PUSH_TOKEN_KEY, token);
  } catch {
    // ignore storage quota errors
  }

  return { token, permission, isVapid };
}

export interface ServerPushBroadcastResult {
  attempted: boolean;
  sent: number;
  failed: number;
  vapidDevices: number;
  error?: string;
}

export async function dispatchAdminBroadcast(params: {
  titleKo: string;
  titleEn: string;
  bodyKo: string;
  bodyEn: string;
  gold: number;
  hpPotions?: number;
  mpPotions?: number;
  channels: {
    inGameMail: boolean;
    googleSheetEmail: boolean;
    pushAlert: boolean;
  };
}): Promise<{
  record: AdminBroadcastRecord;
  sheetDispatched: boolean;
  serverPushResult: ServerPushBroadcastResult;
}> {
  const subscribers = loadSubscribers();
  const record: AdminBroadcastRecord = {
    id: `bc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    titleKo: params.titleKo.trim() || params.titleEn.trim(),
    titleEn: params.titleEn.trim() || params.titleKo.trim(),
    bodyKo: params.bodyKo.trim() || params.bodyEn.trim(),
    bodyEn: params.bodyEn.trim() || params.bodyKo.trim(),
    gold: Math.max(0, Math.floor(params.gold || 0)),
    hpPotions: Math.max(0, Math.floor(params.hpPotions || 0)),
    mpPotions: Math.max(0, Math.floor(params.mpPotions || 0)),
    channels: params.channels,
    recipientCount: subscribers.length,
    sentAt: Date.now(),
  };

  const prev = loadBroadcasts();
  writeJson(BROADCASTS_STORAGE_KEY, [record, ...prev]);

  if (
    params.channels.pushAlert &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    try {
      new window.Notification(record.titleKo || record.titleEn, {
        body: `${record.bodyKo}${record.gold > 0 ? ` (+${record.gold}G)` : ''}`,
        icon: '/hs-assets/brand/pwa-icon-192.png',
      });
    } catch {
      // ignore Notification constructor restrictions in headless browsers
    }
  }

  const vapidCount = subscribers.filter((s) => isRealVapidSubscriptionToken(s.pushToken)).length;
  let serverPushResult: ServerPushBroadcastResult = {
    attempted: false,
    sent: 0,
    failed: 0,
    vapidDevices: vapidCount,
  };

  if (params.channels.pushAlert && vapidCount > 0 && typeof fetch === 'function') {
    serverPushResult.attempted = true;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = ctrl ? window.setTimeout(() => ctrl.abort(), 3000) : null;
    try {
      const pushRes = await fetch(PUSH_SERVER_BROADCAST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: record.titleKo || record.titleEn,
          body: `${record.bodyKo}${record.gold > 0 ? ` (+${record.gold}G)` : ''}`,
          url: '/game',
          subscribers,
        }),
        signal: ctrl?.signal,
      });
      if (pushRes.ok) {
        const json = (await pushRes.json()) as {
          sent?: number;
          failed?: number;
          vapidDevices?: number;
        };
        serverPushResult = {
          attempted: true,
          sent: Number(json.sent || 0),
          failed: Number(json.failed || 0),
          vapidDevices: Number(json.vapidDevices ?? vapidCount),
        };
      } else {
        serverPushResult.error = `HTTP ${pushRes.status}`;
      }
    } catch {
      serverPushResult.error = 'local_push_server_unreachable';
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  }

  let sheetDispatched = false;
  const webhookUrl = getWebhookUrl();
  if (webhookUrl && params.channels.googleSheetEmail) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'broadcast_all',
          broadcast: record,
          subscribers,
        }),
      });
      sheetDispatched = true;
    } catch {
      sheetDispatched = false;
    }
  }

  return { record, sheetDispatched, serverPushResult };
}

export async function syncSubscribersFromWebhook(): Promise<{ imported: number; ok: boolean }> {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return { imported: 0, ok: false };
  try {
    const res = await fetch(`${webhookUrl}?action=list_subscribers`);
    if (!res.ok) return { imported: 0, ok: false };
    const data = (await res.json()) as { subscribers?: QuestSubscriberRecord[] };
    if (!Array.isArray(data.subscribers)) return { imported: 0, ok: false };
    const current = loadSubscribers();
    const byId = new Map(current.map((s) => [s.email || s.pushToken || s.id, s]));
    let imported = 0;
    for (const row of data.subscribers) {
      const k = row.email || row.pushToken || row.id;
      if (!byId.has(k)) imported += 1;
      byId.set(k, { ...row, sheetSynced: true });
    }
    writeJson(SUBSCRIBERS_STORAGE_KEY, Array.from(byId.values()));
    return { imported, ok: true };
  } catch {
    return { imported: 0, ok: false };
  }
}

export const APPS_SCRIPT_TEMPLATE = `// Google Sheet -> Extensions -> Apps Script 에 붙여넣고 웹 앱으로 배포하세요.
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Subscribers')
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Subscribers');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', 'PlayerName', 'Email', 'PushToken', 'Permission', 'Lang', 'UpdatedAt']);
  }
  var data = JSON.parse(e.postData.contents || '{}');
  if (data.action === 'register_subscriber' && data.subscriber) {
    var s = data.subscriber;
    sheet.appendRow([s.id, s.playerName, s.email, s.pushToken, s.pushPermission, s.lang, new Date(s.updatedAt).toISOString()]);
  }
  if (data.action === 'broadcast_all' && data.broadcast) {
    var b = data.broadcast;
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var email = rows[i][2];
      if (email) {
        MailApp.sendEmail(email, '[SNSHero] ' + b.titleKo, b.bodyKo + '\\n보상 골드: ' + b.gold + 'G');
      }
    }
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Subscribers');
  if (!sheet) return ContentService.createTextOutput(JSON.stringify({ subscribers: [] })).setMimeType(ContentService.MimeType.JSON);
  var rows = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    out.push({
      id: rows[i][0], playerName: rows[i][1], email: rows[i][2],
      pushToken: rows[i][3], pushPermission: rows[i][4], lang: rows[i][5],
      updatedAt: new Date(rows[i][6]).getTime() || Date.now(), sheetSynced: true
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ subscribers: out })).setMimeType(ContentService.MimeType.JSON);
}`;
