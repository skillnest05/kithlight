import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A sound like a short word, again and again, as a file that Chrome takes for the microphone. */
export const makeVoice = (): string => {
  const rate = 48_000;
  const sound = Buffer.alloc(44 + rate * 2 * 2);
  for (let i = 0; i < rate * 2; i++) {
    const t = (i / rate) % 1;
    const loud = t < 0.55 ? Math.sin((Math.PI * t) / 0.55) ** 0.5 : 0;
    const pitch = 130 + 30 * t;
    let wave = 0;
    for (let n = 1; n < 24; n++) {
      const tone = n * pitch;
      const mouth =
        Math.exp(-(((tone - 500 - 500 * t) / 180) ** 2)) +
        0.6 * Math.exp(-(((tone - 1700) / 260) ** 2));
      wave += mouth * Math.sin(2 * Math.PI * tone * t);
    }
    sound.writeInt16LE(Math.round(9000 * loud * Math.max(-1, Math.min(1, wave / 2))), 44 + i * 2);
  }
  sound.write('RIFF', 0);
  sound.writeUInt32LE(36 + rate * 4, 4);
  sound.write('WAVEfmt ', 8);
  sound.writeUInt32LE(16, 16);
  sound.writeUInt16LE(1, 20);
  sound.writeUInt16LE(1, 22);
  sound.writeUInt32LE(rate, 24);
  sound.writeUInt32LE(rate * 2, 28);
  sound.writeUInt16LE(2, 32);
  sound.writeUInt16LE(16, 34);
  sound.write('data', 36);
  sound.writeUInt32LE(rate * 4, 40);
  const file = join(tmpdir(), 'kithlight-test-voice.wav');
  writeFileSync(file, sound);
  return file;
};
