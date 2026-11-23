import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}
export async function passwordDigest(password: string) {
  const salt = randomBytes(16).toString('hex');
  return ['s1', salt, (await derive(password, salt)).toString('hex')].join(':');
}
export async function verifyPassword(password: string, stored?: string | null) {
  const match = /^s1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored ?? '');
  const actual = await derive(password, match?.[1] ?? 'langplot-invalid-account');
  const expected = match ? Buffer.from(match[2]!, 'hex') : Buffer.alloc(64);
  return timingSafeEqual(actual, expected) && !!match;
}
