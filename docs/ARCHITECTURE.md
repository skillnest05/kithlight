# How Kithlight is built

Next.js, React, TypeScript and MongoDB. Almost everything happens in the browser. The server only keeps locked boxes and passes them on.

```
src/core        rules without a browser: games, learning, reminders, locks, listening
src/client      this device: storage, sync, sound, microphone, messages
src/server      the store (memory or MongoDB) and the answers of the API
src/components  screens: person, family, health worker, public pages
src/text        all words in five languages
art, scripts    pictures, sounds and voices are made here and saved in public
```

ESLint stops `core` from using the browser or the server, and `server` from using the screens.

## Data

Everything is an event: a game was played, a reminder was changed, a message was sent. Events are only added, never changed. `core/state.ts` reads them in one fixed order, so two devices with the same events always show the same, in whatever order these came. This is why devices can work offline and meet again without conflicts.

A device saves each event in IndexedDB first. `client/sync.ts` then locks it and sends it, and fetches what is new.

## Locks

The family key is 160 random bits, written with letters that are hard to confuse, and two check signs. All other keys are derived from it with HKDF:

- a number for the family and a pass, which the server compares as a hash
- a key for the "care" room: what the person is called, games, reminders, notes
- a key for the "home" room: relatives, photos, voices, messages

Boxes are locked with AES-256-GCM. Their number and room are bound in, so the server cannot swap them. A code for a health worker holds a secret. The care key is locked with a key made from it, so the server cannot open it, and the server closes the share when it ends.

The server sees when boxes arrive, their size and room, and the times of the next reminders. It does not see what they are.

## Learning

For each activity there is a curve over possible abilities (a Rasch model with luck, on a grid of 101 steps). Every answer bends it, answers in one activity also move the others a little, and time without games widens it. The next step is the one with a chance of success nearest to 80%, one step at a time, and down after two misses. Faces follow spaced retrieval in `core/spaced.ts`.

`core/insight.ts` compares the last seven days with what the model expects from the five weeks before. It speaks of "clearly less" only below −3 standard steps.

## Listening

`core/voice/features.ts` turns sound into MFCC features, and `core/voice/listen.ts` compares them with the taught recordings by dynamic time warping. A word counts only if it is near enough to one word and clearly farther from the others. An audio worklet cuts words out of the sound. Nothing is saved or sent.

## Reminders

While the page is open, the device itself calls. For a closed page the server knows only times. `/api/tick` sends a message without content to the devices of the person, tells the family that an important reminder was not confirmed, and tells the family when nobody has opened Kithlight for two days. Only the known push services can be called.

## Movement

The first page is one day: the sun rises, sets while the page is scrolled, and at the end the lamp burns at night. `art/scenes.mjs` cuts the scene into separate sheets of paper, `src/components/site/stage.tsx` puts them on a stage of 1600 by 900 units, and `src/app/living.css` moves them.

- Only `transform`, `translate`, `rotate`, `scale` and `opacity` are animated, all in CSS. A test checks this.
- One button stops everything and is remembered. Scenes outside the screen rest. With "less movement" set on the device nothing moves, and the scene is complete without it.
- On the screens of the person only the sky moves, slowly and for some minutes, and new things slide into place once. During the games the scenery is not shown at all.
