import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX_PER_KEY = 5;
const OTP_TTL_MS = 5 * 60_000;
const hits = new Map<string, number[]>();

function isRateLimited(key: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_PER_KEY) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    hits.set(key, prev);
    return { limited: true, retryAfterSec };
  }
  prev.push(now);
  hits.set(key, prev);
  if (hits.size > 500) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
    }
  }
  return { limited: false, retryAfterSec: 0 };
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

async function readJsonBody(
  req: IncomingMessage & { body?: unknown }
): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s()-]/g, '').trim();
  if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) return null;
  return cleaned;
}

function getTwilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() || '';
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() || '';
  const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim() || '';
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim() || '';
  const signingSecret =
    process.env.OTP_SIGNING_SECRET?.trim() || authToken || 'smart-life-dev-secret';

  const hasVerify = Boolean(accountSid && authToken && verifyServiceSid);
  const hasMessaging = Boolean(accountSid && authToken && fromNumber);

  return {
    accountSid,
    authToken,
    verifyServiceSid,
    fromNumber,
    signingSecret,
    configured: hasVerify || hasMessaging,
    mode: hasVerify ? ('verify' as const) : hasMessaging ? ('messaging' as const) : null,
  };
}

function signChallenge(phone: string, code: string, secret: string): string {
  const exp = Date.now() + OTP_TTL_MS;
  const codeHash = crypto.createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');
  const payload = Buffer.from(JSON.stringify({ phone, codeHash, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyChallenge(
  challengeToken: string,
  phone: string,
  code: string,
  secret: string
): { valid: boolean; reason?: string } {
  const parts = challengeToken.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'Invalid verification session.' };
  const [payload, sig] = parts;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: 'Tampered or invalid OTP session.' };
  }

  let parsed: { phone?: string; codeHash?: string; exp?: number };
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'Malformed OTP session.' };
  }

  if (!parsed.exp || Date.now() > parsed.exp) {
    return { valid: false, reason: 'OTP expired. Please request a new code.' };
  }
  if (parsed.phone !== phone) {
    return { valid: false, reason: 'Phone number mismatch.' };
  }

  const candidateHash = crypto.createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');
  const a = Buffer.from(candidateHash);
  const b = Buffer.from(parsed.codeHash || '');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Incorrect OTP code. Please try again.' };
  }

  return { valid: true };
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    res.end();
    return;
  }

  const cfg = getTwilioConfig();

  if (req.method === 'GET') {
    sendJson(res, 200, { configured: cfg.configured, mode: cfg.mode });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const body = await readJsonBody(req);
  if (!body) {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const action = typeof body.action === 'string' ? body.action : 'send';
  if (action === 'status') {
    sendJson(res, 200, { configured: cfg.configured, mode: cfg.mode });
    return;
  }

  if (!cfg.configured) {
    sendJson(res, 503, {
      code: 'TWILIO_NOT_CONFIGURED',
      error:
        'Twilio SMS is not configured on the server yet. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VERIFY_SERVICE_SID (or TWILIO_FROM_NUMBER) in .env / Vercel Environment Variables, or enable Phone Auth in Supabase Dashboard.',
    });
    return;
  }

  const phone = normalizePhone(body.phone);
  if (!phone) {
    sendJson(res, 400, {
      error: 'Enter a valid mobile number in E.164 format (e.g. +919876543210).',
    });
    return;
  }

  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.socket?.remoteAddress) || 'local';

  const authHeader = `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`;

  if (action === 'send') {
    const rlIp = isRateLimited(`ip:${ip}`);
    const rlPhone = isRateLimited(`phone:${phone}`);
    if (rlIp.limited || rlPhone.limited) {
      const wait = Math.max(rlIp.retryAfterSec, rlPhone.retryAfterSec);
      sendJson(
        res,
        429,
        { error: `Too many OTP requests. Wait ${wait}s before trying again.` },
        { 'Retry-After': String(wait) }
      );
      return;
    }

    try {
      if (cfg.mode === 'verify') {
        const form = new URLSearchParams({ To: phone, Channel: 'sms' });
        const twRes = await fetch(
          `https://verify.twilio.com/v2/Services/${encodeURIComponent(cfg.verifyServiceSid)}/Verifications`,
          {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          }
        );
        const twData = (await twRes.json()) as { status?: string; message?: string };
        if (!twRes.ok) {
          sendJson(res, 502, { error: twData.message || 'Twilio failed to send SMS OTP.' });
          return;
        }
        sendJson(res, 200, { ok: true, mode: 'verify', status: twData.status ?? 'pending' });
        return;
      }

      // Programmable SMS mode
      const code = String(crypto.randomInt(100000, 999999));
      const form = new URLSearchParams({
        To: phone,
        From: cfg.fromNumber,
        Body: `Your Smart Life verification code is ${code}. It expires in 5 minutes.`,
      });
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      const twData = (await twRes.json()) as { sid?: string; message?: string };
      if (!twRes.ok) {
        sendJson(res, 502, { error: twData.message || 'Twilio SMS delivery failed.' });
        return;
      }
      const challengeToken = signChallenge(phone, code, cfg.signingSecret);
      sendJson(res, 200, { ok: true, mode: 'messaging', challengeToken });
      return;
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Unable to reach Twilio SMS API.',
      });
      return;
    }
  }

  if (action === 'verify') {
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    if (code.length < 4 || code.length > 8) {
      sendJson(res, 400, { error: 'Enter the 6-digit SMS verification code.' });
      return;
    }

    try {
      if (cfg.mode === 'verify') {
        const form = new URLSearchParams({ To: phone, Code: code });
        const twRes = await fetch(
          `https://verify.twilio.com/v2/Services/${encodeURIComponent(cfg.verifyServiceSid)}/VerificationCheck`,
          {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          }
        );
        const twData = (await twRes.json()) as { status?: string; valid?: boolean; message?: string };
        if (!twRes.ok || twData.status !== 'approved') {
          sendJson(res, 400, {
            verified: false,
            error: twData.message || 'Incorrect or expired verification code.',
          });
          return;
        }
        sendJson(res, 200, { verified: true, phone });
        return;
      }

      const challengeToken = typeof body.challengeToken === 'string' ? body.challengeToken : '';
      const checked = verifyChallenge(challengeToken, phone, code, cfg.signingSecret);
      if (!checked.valid) {
        sendJson(res, 400, { verified: false, error: checked.reason || 'Invalid OTP.' });
        return;
      }
      sendJson(res, 200, { verified: true, phone });
      return;
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Failed to verify OTP with Twilio.',
      });
      return;
    }
  }

  sendJson(res, 400, { error: `Unsupported action: ${action}` });
}
