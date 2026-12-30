import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { fromBase64, fromUtf8, randomBytes, toBase64, utf8 } from '../src/core/bytes.ts';
import {
  hash,
  lock,
  makeShare,
  newFamilyKey,
  openCircle,
  openShare,
  readCode,
  readShareCode,
  unlock,
  writeCode,
} from '../src/core/keys.ts';

test('base64 brings back every byte', () => {
  fc.assert(
    fc.property(fc.uint8Array({ maxLength: 300 }), (bytes) => {
      expect([...fromBase64(toBase64(bytes))]).toEqual([...bytes]);
    }),
  );
});

test('a written key can be read again, also with small letters, spaces and look-alikes', () => {
  fc.assert(
    fc.property(fc.uint8Array({ minLength: 20, maxLength: 20 }), (bytes) => {
      const code = writeCode(bytes);
      expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{1,4}-?)+$/);
      const messy = code
        .toLowerCase()
        .replaceAll('-', ' ')
        .replaceAll('0', 'o')
        .replaceAll('1', 'l');
      expect([...readCode(messy)!]).toEqual([...bytes]);
    }),
  );
});

test('one wrong or missing sign in a key is noticed', () => {
  let missed = 0;
  for (let i = 0; i < 400; i++) {
    const code = writeCode(randomBytes(20)).replaceAll('-', '');
    const at = i % code.length;
    const wrong = code[at] === 'A' ? 'B' : 'A';
    if (readCode(code.slice(0, at) + wrong + code.slice(at + 1))) missed++;
  }
  expect(missed).toBe(0);
  expect(readCode('')).toBeNull();
  expect(readCode(writeCode(randomBytes(20)).slice(0, -1))).toBeNull();
});

test('the same family key always opens the same circle, and another one does not', async () => {
  const key = newFamilyKey();
  const [a, b, other] = await Promise.all([
    openCircle(key),
    openCircle(key),
    openCircle(newFamilyKey()),
  ]);
  expect([a.id, a.pass]).toEqual([b.id, b.pass]);
  expect(a.id).not.toBe(other.id);
  expect(await hash(a.pass)).not.toBe(a.pass);
  const box = await lock(a.care, utf8('tea at four'), 'event 1');
  expect(fromUtf8(await unlock(b.care, box, 'event 1'))).toBe('tea at four');
  await expect(unlock(b.care, box, 'event 2')).rejects.toThrow();
  await expect(unlock(b.home!, box, 'event 1')).rejects.toThrow();
  await expect(unlock(other.care, box, 'event 1')).rejects.toThrow();
  box[20]! ^= 1;
  await expect(unlock(b.care, box, 'event 1')).rejects.toThrow();
});

test('a share code opens the games and reminders, but never the faces and voices', async () => {
  const key = newFamilyKey();
  const circle = await openCircle(key);
  const share = await makeShare(key);
  expect(await readShareCode(share.code)).toEqual({ id: share.id, pass: share.pass });
  const care = await openShare(share.code, share.box);
  const game = await lock(circle.care, utf8('a game'), 'x');
  const face = await lock(circle.home!, utf8('a face'), 'x');
  expect(fromUtf8(await unlock(care, game, 'x'))).toBe('a game');
  await expect(unlock(care, face, 'x')).rejects.toThrow();
  expect(await readShareCode('not a code')).toBeNull();
  await expect(openShare('not a code', share.box)).rejects.toThrow();
  const other = await makeShare(key);
  await expect(openShare(other.code, share.box)).rejects.toThrow();
});
