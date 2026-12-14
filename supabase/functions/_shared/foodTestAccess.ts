const encoder = new TextEncoder();

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function createFoodTestAccessToken(secret: string, userId: string, expiresInSeconds = 1800): Promise<string> {
  const payload = base64Url(encoder.encode(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + expiresInSeconds, nonce: crypto.randomUUID() })));
  const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), encoder.encode(payload));
  return `${payload}.${base64Url(new Uint8Array(signature))}`;
}

export async function verifyFoodTestAccessToken(secret: string, token: string): Promise<{ sub: string; nonce: string } | null> {
  const [payload, supplied, extra] = token.split('.');
  if (!payload || !supplied || extra) return null;
  try {
    const valid = await crypto.subtle.verify('HMAC', await signingKey(secret), decodeBase64Url(supplied), encoder.encode(payload));
    if (!valid) return null;
    const parsed = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    if (typeof parsed.sub !== 'string' || typeof parsed.nonce !== 'string'
      || !Number.isInteger(parsed.exp) || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return { sub: parsed.sub, nonce: parsed.nonce };
  } catch {
    return null;
  }
}
