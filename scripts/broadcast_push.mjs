#!/usr/bin/env node
/**
 * SNSHero W3C Web Push (VAPID) Broadcast CLI
 * ------------------------------------------
 * Reads registered subscribers from a Google Sheet Apps Script webhook (or local JSON file),
 * filters valid PushSubscription JSON tokens, and dispatches real remote Web Push payloads
 * via `web-push`.
 *
 * Usage:
 *   npm run push:broadcast -- --title "제목" --body "본문"
 *   node scripts/broadcast_push.mjs --title "보상 도착" --body "엘윈 마을 메일함 확인!" --url "/game" --dry-run
 */

import 'dotenv/config';
import fs from 'fs';
import webpush from 'web-push';

function parseArgs(argv) {
  const args = {
    title: 'SNSHero (눈히어로)',
    body: '새로운 보상 메일 및 이벤트 소식이 도착했습니다!',
    url: '/game',
    webhook: process.env.GSHEET_WEBHOOK_URL || '',
    file: '',
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--title' && argv[i + 1]) args.title = argv[++i];
    else if (tok === '--body' && argv[i + 1]) args.body = argv[++i];
    else if (tok === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (tok === '--webhook' && argv[i + 1]) args.webhook = argv[++i];
    else if (tok === '--file' && argv[i + 1]) args.file = argv[++i];
    else if (tok === '--dry-run') args.dryRun = true;
  }
  return args;
}

function parseVapidSubscription(token) {
  if (!token || typeof token !== 'string') return null;
  const trimmed = token.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const sub = JSON.parse(trimmed);
    if (
      sub &&
      typeof sub.endpoint === 'string' &&
      sub.endpoint.startsWith('http') &&
      sub.keys &&
      typeof sub.keys.p256dh === 'string' &&
      typeof sub.keys.auth === 'string'
    ) {
      return sub;
    }
  } catch {
    return null;
  }
  return null;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:dryudryu@gmail.com').trim();

  if (!publicKey || !privateKey) {
    console.error('[push:broadcast] Missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY in .env');
    process.exit(1);
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  let subscribers = [];
  if (opts.file) {
    const raw = JSON.parse(fs.readFileSync(opts.file, 'utf8'));
    subscribers = Array.isArray(raw) ? raw : raw.subscribers || [];
  } else if (opts.webhook) {
    const res = await fetch(`${opts.webhook}?action=list_subscribers`);
    if (!res.ok) {
      throw new Error(`Webhook HTTP ${res.status}`);
    }
    const data = await res.json();
    subscribers = Array.isArray(data.subscribers) ? data.subscribers : [];
  } else {
    console.log('[push:broadcast] No --webhook or GSHEET_WEBHOOK_URL or --file configured.');
    console.log('[push:broadcast] Pass --webhook "https://script.google.com/macros/s/.../exec" or --file subscribers.json');
    if (opts.dryRun) {
      console.log('[push:broadcast] Dry-run check passed (VAPID keys loaded).');
      return;
    }
    return;
  }

  const vapidTargets = [];
  const seenEndpoints = new Set();
  for (const row of subscribers) {
    const rawToken = typeof row === 'string' ? row : row?.pushToken || '';
    const sub = parseVapidSubscription(rawToken);
    if (sub && !seenEndpoints.has(sub.endpoint)) {
      seenEndpoints.add(sub.endpoint);
      vapidTargets.push(sub);
    }
  }

  console.log(
    `[push:broadcast] Loaded ${subscribers.length} subscribers -> ${vapidTargets.length} unique VAPID endpoints.`,
  );

  if (opts.dryRun) {
    console.log('[push:broadcast] Dry-run complete. No notifications dispatched.');
    return;
  }

  const payload = JSON.stringify({
    title: opts.title,
    body: opts.body,
    icon: '/hs-assets/brand/pwa-icon-192.png',
    badge: '/hs-assets/brand/pwa-icon-192.png',
    data: { url: opts.url },
    tag: `snshero-broadcast-${Date.now()}`,
  });

  let sent = 0;
  let failed = 0;
  for (const sub of vapidTargets) {
    try {
      await webpush.sendNotification(sub, payload);
      sent += 1;
    } catch (err) {
      failed += 1;
      console.warn(`[push:broadcast] Failed endpoint ${sub.endpoint.slice(0, 48)}...:`, err?.statusCode || err?.message);
    }
  }

  console.log(`[push:broadcast] Done: sent=${sent}, failed=${failed}`);
}

main().catch((err) => {
  console.error('[push:broadcast] Fatal error:', err);
  process.exit(1);
});
