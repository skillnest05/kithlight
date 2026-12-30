/**
 * How well the app knows a person's own words, on public recordings that the project did not make.
 * node scripts/measure-listen.ts <folder with one folder of wav files for each word> [tune]
 *
 * Every speaker teaches "yes", "no", "stop" and "go" with their first recordings, and the last
 * ones are the test. Other words by the same speaker must not be taken for one of the four.
 * Half of the speakers were used to set the limits ("tune"). The published numbers come from the other half.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { addNoise, shapeOf, takeOf, type Take } from '../src/core/voice/features.ts';
import { hear, learnWords } from '../src/core/voice/listen.ts';

/** The speakers are shared out over this many threads. */
const THREADS = 4;
const [folder, mode] = isMainThread ? process.argv.slice(2) : (workerData.args as string[]);
if (!folder) throw new Error('Name the folder with the recordings.');
const COMMANDS = ['yes', 'no', 'stop', 'go'];

const readWav = (path: string): Float32Array => {
  const file = readFileSync(path);
  const at = file.indexOf('data') + 8;
  return Float32Array.from(
    { length: (file.length - at) >> 1 },
    (_, i) => file.readInt16LE(at + i * 2) / 32768,
  );
};
const measure = (part: number) => {
  const speakers = new Map<string, Map<string, string[]>>();
  const folders = readdirSync(folder, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );
  for (const { name: word } of folders)
    for (const file of readdirSync(join(folder, word))
      .filter((name) => name.endsWith('.wav'))
      .sort()) {
      const speaker = file.split('_')[0]!;
      const words = speakers.get(speaker) ?? new Map<string, string[]>();
      words.set(word, [...(words.get(word) ?? []), join(folder, word, file)]);
      speakers.set(speaker, words);
    }
  /** At least two of the four words, each with two recordings or more to teach and one to test. */
  const usable = [...speakers].filter(
    ([, words]) => COMMANDS.filter((word) => (words.get(word)?.length ?? 0) >= 3).length >= 2,
  );
  const mine = usable
    .filter(([speaker]) => parseInt(speaker.slice(-1), 16) % 2 === (mode === 'tune' ? 0 : 1))
    .filter((_, i) => i % THREADS === part);

  const total = { right: 0, wrong: 0, asked: 0, other: 0, fooled: 0, silent: 0 };
  const noisy = { right: 0, wrong: 0, asked: 0 };
  let people = 0;
  for (const [, words] of mine) {
    const lists = COMMANDS.filter((word) => (words.get(word)?.length ?? 0) >= 3);
    const taught: [string, Take[]][] = lists.map((word) => [
      word,
      words
        .get(word)!
        .slice(0, -1)
        .slice(0, 4)
        .map((file) => takeOf(readWav(file)))
        .filter((take) => take !== null),
    ]);
    if (taught.some(([, takes]) => takes.length < 2)) continue;
    people++;
    const ears = learnWords(taught);
    for (const word of lists) {
      const sound = readWav(words.get(word)!.at(-1)!);
      for (const [score, heard] of [
        [total, sound],
        [noisy, addNoise(sound, 0.25, 1000 + people)],
      ] as const) {
        const shape = shapeOf(heard);
        const said = shape && hear(ears, shape).word;
        if (said === word) score.right++;
        else if (said) score.wrong++;
        else score.asked++;
      }
    }
    for (const [word, files] of words) {
      if (lists.includes(word)) continue;
      for (const file of files) {
        const shape = shapeOf(readWav(file));
        if (!shape) continue;
        total.other++;
        if (hear(ears, shape).word) total.fooled++;
      }
    }
  }
  return { people, total, noisy };
};
const share = (part: number, all: number) => `${((100 * part) / all).toFixed(1)}%`;
const show = (name: string, s: { right: number; wrong: number; asked: number }) => {
  const all = s.right + s.wrong + s.asked;
  console.log(
    `${name}: ${all} words. Known ${share(s.right, all)}, asked again ${share(s.asked, all)}, taken for another word ${share(s.wrong, all)}`,
  );
};
type Result = ReturnType<typeof measure>;
if (!isMainThread) {
  parentPort!.postMessage(measure(workerData.part as number));
} else {
  const parts = await Promise.all(
    Array.from(
      { length: THREADS },
      (_, part) =>
        new Promise<Result>((done, fail) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { part, args: process.argv.slice(2) },
          });
          worker.once('message', done).once('error', fail);
        }),
    ),
  );
  const add = <T extends Record<string, number>>(list: T[]): T =>
    Object.fromEntries(
      Object.keys(list[0]!).map((key) => [key, list.reduce((sum, one) => sum + one[key]!, 0)]),
    ) as T;
  const people = parts.reduce((sum, part) => sum + part.people, 0);
  const total = add(parts.map((part) => part.total));
  const noisy = add(parts.map((part) => part.noisy));
  console.log(`${mode === 'tune' ? 'Tuning' : 'Test'} speakers: ${people}`);
  show('As recorded', total);
  show('With added noise', noisy);
  console.log(
    `Other words: ${total.other}. Taken for a command ${share(total.fooled, total.other)}`,
  );
}
