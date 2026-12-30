import { fromBase64, randomBytes, toBase64, utf8, type Bytes } from './bytes.ts';

/**
 * One family key opens everything of a family circle. Two smaller keys come from it:
 * "care" opens games, reminders and notes, and "home" opens faces, voices and messages.
 * A health worker only ever gets the care key.
 */
export type Room = 'care' | 'home';
export interface CircleKeys {
  id: string;
  /** Shown to the server to prove membership. The server keeps only its hash. */
  pass: string;
  care: CryptoKey;
  home: CryptoKey | null;
}

const derive = async (
  key: Uint8Array<ArrayBuffer>,
  purpose: string,
  length: number,
): Promise<Bytes> => {
  const base = await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']);
  const how = { name: 'HKDF', hash: 'SHA-256', salt: utf8('kithlight'), info: utf8(purpose) };
  return new Uint8Array(await crypto.subtle.deriveBits(how, base, length * 8));
};
const lockKey = (raw: Bytes) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export const newFamilyKey = (): Bytes => randomBytes(20);

export const openCircle = async (familyKey: Bytes): Promise<CircleKeys> => {
  const [id, pass, care, home] = await Promise.all([
    derive(familyKey, 'circle id', 16),
    derive(familyKey, 'server pass', 32),
    derive(familyKey, 'care', 32),
    derive(familyKey, 'home', 32),
  ]);
  return {
    id: toBase64(id),
    pass: toBase64(pass),
    care: await lockKey(care),
    home: await lockKey(home),
  };
};

// Letters and digits that nobody mixes up when reading them from paper: no I, L, O or U.
const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Two signs. Since 1021 is a prime number, every single slip and every swap changes them. */
const checkSigns = (signs: string): string => {
  let sum = 0;
  for (const sign of signs) sum = (sum * 33 + SIGNS.indexOf(sign)) % 1021;
  return SIGNS[sum >> 5]! + SIGNS[sum & 31]!;
};

const toSigns = (bytes: Uint8Array): string => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += SIGNS[(value >>> bits) & 31];
    }
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? out + SIGNS[(value << (5 - bits)) & 31] : out;
};

const fromSigns = (signs: string): Bytes => {
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const sign of signs) {
    value = (value << 5) | SIGNS.indexOf(sign);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return new Uint8Array(out);
};

const inGroups = (signs: string) => signs.match(/.{1,4}/g)!.join('-');

/** The key as people write it down: groups of four signs, with two more signs that find slips. */
export const writeCode = (key: Uint8Array): string => {
  const signs = toSigns(key);
  return inGroups(signs + checkSigns(signs));
};

/** Reads a written key, and forgives small letters, spaces and look-alike signs. */
export const readCode = (text: string, length = 20): Bytes | null => {
  const signs = text
    .toUpperCase()
    .replaceAll(/[IL]/g, '1')
    .replaceAll('O', '0')
    .replaceAll(/[^0-9A-Z]/g, '');
  const wanted = Math.ceil((length * 8) / 5);
  if (signs.length !== wanted + 2 || [...signs].some((sign) => !SIGNS.includes(sign))) return null;
  const body = signs.slice(0, -2);
  return checkSigns(body) === signs.slice(-2) ? fromSigns(body) : null;
};

/** Locks bytes. The label is not secret, but a lock only opens with the same label. */
export const lock = async (key: CryptoKey, plain: Bytes, label: string): Promise<Bytes> => {
  const iv = randomBytes(12);
  const how = { name: 'AES-GCM', iv, additionalData: utf8(label) };
  const box = new Uint8Array(await crypto.subtle.encrypt(how, key, plain));
  const out = new Uint8Array(12 + box.length);
  out.set(iv);
  out.set(box, 12);
  return out;
};

export const unlock = async (key: CryptoKey, box: Bytes, label: string): Promise<Bytes> => {
  const how = { name: 'AES-GCM', iv: box.slice(0, 12), additionalData: utf8(label) };
  return new Uint8Array(await crypto.subtle.decrypt(how, key, box.slice(12)));
};

/** What a health worker needs, from a code that the family makes and that ends by itself. */
export interface Share {
  code: string;
  /** The address of the share on the server. */
  id: string;
  /** Shown to the server to fetch or end the share. */
  pass: string;
  /** The care key, locked with the code. */
  box: string;
}

const shareParts = async (secret: Bytes) => {
  const [id, pass, key] = await Promise.all([
    derive(secret, 'share id', 16),
    derive(secret, 'share pass', 32),
    derive(secret, 'share lock', 32),
  ]);
  return { id: toBase64(id), pass: toBase64(pass), key: await lockKey(key) };
};

export const makeShare = async (familyKey: Bytes): Promise<Share> => {
  const secret = randomBytes(15);
  const { id, pass, key } = await shareParts(secret);
  const care = await derive(familyKey, 'care', 32);
  return { code: writeCode(secret), id, pass, box: toBase64(await lock(key, care, `share ${id}`)) };
};

export const readShareCode = async (code: string): Promise<{ id: string; pass: string } | null> => {
  const secret = readCode(code, 15);
  if (!secret) return null;
  const { id, pass } = await shareParts(secret);
  return { id, pass };
};

/** Opens the care key of a share. The home key stays with the family. */
export const openShare = async (code: string, box: string): Promise<CryptoKey> => {
  const secret = readCode(code, 15);
  if (!secret) throw new Error('This is not a share code.');
  const { id, key } = await shareParts(secret);
  return lockKey(await unlock(key, fromBase64(box), `share ${id}`));
};

export const hash = async (text: string): Promise<string> =>
  toBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(text))));
