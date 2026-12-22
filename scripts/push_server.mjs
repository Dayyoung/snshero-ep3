#!/usr/bin/env node
/**
 * SNSHero Local Web Push Dispatcher Server (port 3001)
 * ----------------------------------------------------
 * Receives subscriber PushSubscription tokens from `/admin` (or Google Sheet sync)
 * and sends real W3C Web Push notifications via `web-push` + VAPID keys in `.env`.
 *
 * Usage:
 *   npm run push:server
 */

import 'dotenv/config';
import http from 'http';
import webpush from 'web-push';

const PORT = Number(process.env.PUSH_SERVER_PORT || 3001);
const PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || '').trim();
const PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:dryudryu@gmail.com').trim();
const VAPID_CONFIGURED = Boolean(PUBLIC_KEY && PRIVATE_KEY);

if (VAPID_CONFIGURED) {
  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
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

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const urlPath = (req.url || '').split('?')[0];

  if (req.method === 'GET' && urlPath === '/health') {
    sendJson(res, 200, { ok: true, vapidConfigured: VAPID_CONFIGURED, port: PORT });
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/push/broadcast') {
    if (!VAPID_CONFIGURED) {
      sendJson(res, 500, { ok: false, error: 'VAPID keys are not configured in .env' });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const subscribers = Array.isArray(body.subscribers) ? body.subscribers : [];
      const title = String(body.title || 'SNSHero (눈히어로)');
      const message = String(body.body || '새로운 소식이 도착했습니다!');
      const targetUrl = String(body.url || '/game');

      const seen = new Set();
      const targets = [];
      for (const item of subscribers) {
        const rawToken = typeof item === 'string' ? item : item?.pushToken || '';
        const sub = parseVapidSubscription(rawToken);
        if (sub && !seen.has(sub.endpoint)) {
          seen.add(sub.endpoint);
          targets.push(sub);
        }
      }

      const payload = JSON.stringify({
        title,
        body: message,
        icon: '/hs-assets/brand/pwa-icon-192.png',
        badge: '/hs-assets/brand/pwa-icon-192.png',
        data: { url: targetUrl },
        tag: `snshero-srv-${Date.now()}`,
      });

      const results = await Promise.allSettled(
        targets.map((sub) => webpush.sendNotification(sub, payload)),
      );
      const sent = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - sent;

      sendJson(res, 200, {
        ok: true,
        total: subscribers.length,
        vapidDevices: targets.length,
        sent,
        failed,
      });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err?.message || 'Bad request' });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[push:server] Listening on http://127.0.0.1:${PORT} (VAPID=${VAPID_CONFIGURED})`);
});
