import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import {
  hashPassword,
  isSafeHttpOrRelativeUrl,
  resolveSafeFilePath,
  sanitizeFileName,
  signDownloadToken,
  signSessionToken,
  signWebhookBody,
  verifyDownloadToken,
  verifyPassword,
  verifySessionToken,
  verifyWebhookSignature,
} from '../server/security.ts';

test('scrypt password hashing verifies valid passwords and rejects wrong ones', () => {
  const hash = hashPassword('StrongPass!2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass!2026', hash), false);
});

test('session token signing rejects tampered signatures and expired tokens', () => {
  const token = signSessionToken({ sub: 'usr-1', email: 'buyer@example.com', role: 'customer' }, 1);
  const payload = verifySessionToken(token);
  assert.equal(payload?.sub, 'usr-1');
  assert.equal(payload?.role, 'customer');

  const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifySessionToken(tampered), null);

  const expired = signSessionToken({ sub: 'usr-1', email: 'buyer@example.com', role: 'customer' }, -1);
  assert.equal(verifySessionToken(expired), null);
});

test('temporary download tokens enforce signature and expiry', () => {
  const token = signDownloadToken({ orderId: 'ord-1', productId: 'p-1', fileId: 'f-1', userId: 'u-1' }, 60);
  const verified = verifyDownloadToken(token);
  assert.equal(verified?.productId, 'p-1');
  assert.equal(verified?.userId, 'u-1');

  assert.equal(verifyDownloadToken(`${token}x`), null);

  const expired = signDownloadToken({ orderId: 'ord-1', productId: 'p-1', fileId: 'f-1', userId: 'u-1' }, -5);
  assert.equal(verifyDownloadToken(expired), null);
});

test('webhook HMAC-SHA256 signature verification blocks forged payloads', () => {
  const rawBody = JSON.stringify({ event: 'payment.captured', amount: 79900 });
  const validSig = signWebhookBody(rawBody);
  assert.equal(verifyWebhookSignature(rawBody, validSig), true);
  assert.equal(verifyWebhookSignature(rawBody, '000000'), false);
  assert.equal(verifyWebhookSignature(JSON.stringify({ event: 'payment.captured', amount: 100 }), validSig), false);
});

test('path traversal protection confines files inside private storage root', () => {
  const baseDir = path.resolve(process.cwd(), 'storage', 'private_files');
  assert.ok(resolveSafeFilePath(baseDir, 'asset.pdf'));
  assert.equal(resolveSafeFilePath(baseDir, '../../etc/passwd'), null);
  assert.equal(resolveSafeFilePath(baseDir, '../data/store.json'), null);
  assert.equal(resolveSafeFilePath(baseDir, 'valid\0evil.pdf'), null);
  assert.equal(sanitizeFileName('../../evil<script>.pdf'), 'evil_script_.pdf');
});

test('URL validation blocks unsafe schemes', () => {
  assert.equal(isSafeHttpOrRelativeUrl('/api/previews/sample.png'), true);
  assert.equal(isSafeHttpOrRelativeUrl('https://abhimandigital.store/cover.jpg'), true);
  assert.equal(isSafeHttpOrRelativeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpOrRelativeUrl('data:text/html,<script>alert(1)</script>'), false);
});
