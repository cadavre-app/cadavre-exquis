import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import nodemailer from 'nodemailer';
import { describe, expect, it } from 'vitest';
import { dkimFromEnv, domainOfAddress, normalizePrivateKey } from '../config.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const bareBase64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');

describe('DKIM configuration', () => {
  it('accepts PEM, escaped PEM and bare base64 keys', () => {
    for (const input of [pem, pem.replace(/\n/g, '\\n'), bareBase64]) {
      const normalized = normalizePrivateKey(input);
      expect(createPublicKey(normalized).asymmetricKeyType).toBe('rsa');
    }
  });

  it('takes the domain from SMTP_FROM unless DKIM_DOMAIN is set', () => {
    expect(domainOfAddress('Cadavre Exquis <noreply@Cadavre-App.de>')).toBe('cadavre-app.de');
    expect(domainOfAddress('noreply@example.org')).toBe('example.org');
    expect(dkimFromEnv({}, 'x@example.org')).toBeNull();

    const fromSender = dkimFromEnv({ DKIM_PRIVATE_KEY: bareBase64 }, 'A <noreply@example.org>');
    expect(fromSender).toMatchObject({ domainName: 'example.org', keySelector: 'cadavre' });

    const explicit = dkimFromEnv(
      { DKIM_PRIVATE_KEY: bareBase64, DKIM_DOMAIN: 'mail.example.org', DKIM_SELECTOR: 's1' },
      'A <noreply@example.org>',
    );
    expect(explicit).toMatchObject({ domainName: 'mail.example.org', keySelector: 's1' });
  });

  it('signs outgoing mail with a verifiable DKIM-Signature header', async () => {
    const dkim = dkimFromEnv({ DKIM_PRIVATE_KEY: bareBase64 }, 'A <noreply@example.org>')!;
    const transport = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
    const info = await transport.sendMail({
      from: 'A <noreply@example.org>',
      to: 'b@example.com',
      subject: 'Hi',
      text: 'Hello',
      dkim,
    });
    const raw = (info.message as Buffer).toString();
    expect(raw).toMatch(/^DKIM-Signature: v=1; a=rsa-sha256; c=relaxed\/relaxed; d=example\.org;\s+q=dns\/txt; s=cadavre;/m);
    // A 2048-bit RSA signature is 256 bytes.
    const b = /\bb=([A-Za-z0-9+/=\s]+)$/m.exec(raw.split(/\r?\n(?=\S)/).find((l) => l.startsWith('DKIM-Signature'))!);
    expect(Buffer.from(b![1]!.replace(/\s+/g, ''), 'base64')).toHaveLength(256);
  });
});
