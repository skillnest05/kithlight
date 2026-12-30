# Kithlight

Memory games in a voice they love. Kithlight is a calm web app for people living with dementia and for their families. A relative records about 60 short sentences, and from then on every question, every praise and every reminder comes in that voice, in any language.

Made by [SKILLNEST](https://skillnest-beige.vercel.app)

**It is not a medical product.** It does not treat, slow down or detect dementia. No person with dementia has tried it yet.

## What it does

**For the person:** four large pictures, no menus and no wrong answers.

- **Seven activities:** names and faces, matching pairs, finding things, the own morning in the right order, woven patterns, things and sounds from home, and talking together about songs and sayings.
- **It learns.** A small learning model on the device picks each step so that about eight of ten answers go well. Names come back after growing pauses. When someone gets tired, the visit ends kindly.
- **It speaks and listens in any language.** The person says "yes", "no", "again", "stop" and "help" four times each. Kithlight compares later words with these recordings, on the device.
- **It reminds** of medicine, water, meals, walks and appointments, shows a day clock, and calls the family with one touch.

**For the family:** results in plain words with the reason for every step, alerts when a medicine is not confirmed or help is wanted, voice messages and photos, reminders, a calendar file for the phone and a report for printing.

**For health workers:** a code from the family opens games, reminders and notes for a limited time, without photos, voices or messages. A week is compared only with the person's own earlier weeks.

**Everywhere:** it works without internet, on phones, tablets and computers. Ready-made voices and texts are there in English, Hindi, Assamese, Bengali and Nepali. All data is locked on the device before it is sent.

The demo at `/demo` shows all three sides with a made-up family. It needs no account.

## What was measured

Each test was run once, on data that was not used for setting it up.

| Listening, 33 speakers of a public collection |              Result |
| --------------------------------------------- | ------------------: |
| Taught word understood                        |      90% (73 words) |
| The same with added noise                     |                 77% |
| Taken for a wrong command                     |                2.7% |
| Other words taken for a command               | **25%** (357 words) |

| Fitting the games, 300 made-up people           | Went well | Between 7 and 9 of 10 |
| ----------------------------------------------- | --------: | --------------------: |
| Learning model                                  |       82% |        all the people |
| Simple rule: up after three right, down on miss |       82% |        all the people |
| Same step for everyone                          |       76% |                   47% |

So the learning model is not better than the simple rule at keeping the games easy enough. It is there because it can give reasons and compare weeks. It called 0.3% of unchanged weeks "clearly less", and noticed 29% of small, 88% of middle and 99% of large drops.

The speakers said English words and were not old people with dementia. The made-up people answer by the same kind of curve that the model assumes, so real people will fit less well.

## Honest limits

- The Hindi, Assamese, Bengali and Nepali texts were not checked by native speakers yet, and the ready-made voices can sound unnatural.
- Talk in the room can be taken for a command, so everything also works by touch, and medicine counts as taken only after a touch.
- A web page cannot ring reliably when it is closed. Keep the tablet open on its clock, and save important reminders in the calendar of a phone too.
- A loved voice comforts many people and upsets some.
- If every device and the family key are lost, nobody can open the data again.
- The pages "How it works" and "Privacy" are only in English.

## Run it

You need Node 22.

```
npm install
npm run dev
```

Open <http://localhost:3000>. Without a database, families live only in the memory of this server until it stops.

## Put it online

1. Import the repository at Vercel. The free plan is enough.
2. Make a database user in MongoDB Atlas. The free cluster is enough.
3. Run `npm run push-keys`. It writes the keys for messages on phones into `.env.local`.
4. Set `MONGODB_URI`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `CRON_SECRET` at Vercel. [.env.example](.env.example) explains each one.

Without step 2 the demo works, but nobody can begin a family.

Calls for help reach phones at once. Reminders for a _closed_ tablet need a visit to `/api/tick` every few minutes, and the free plan of Vercel only makes one a day. A free timer service such as cron-job.org can do it, with the header `Authorization: Bearer <CRON_SECRET>`. An open tablet needs none of this.

## Checks

| Command                                  | What it checks                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------------------- |
| `npm run lint`, `npm run typecheck`      | The code                                                                                |
| `npm run coverage`                       | The core, the locks, the sync and the server. With `MONGODB_TEST_URI` also on MongoDB   |
| `npm run build`, then `npm run e2e`      | The real site on a computer and a phone: games, two devices, offline, WCAG 2.2 AA rules |
| `npm run lighthouse`                     | At least 90 of 100 for speed, accessibility, good practice and search                   |
| `npm run measure:play`                   | The numbers about fitting the games                                                     |
| `npm run measure:listen -- <recordings>` | The numbers about listening                                                             |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together.

## Credits

- English, Hindi, Assamese and Bengali voices: [indic-tiny-tts by Sulabh Katiyar](https://huggingface.co/sulabhkatiyar), CC BY 4.0, trained on Rasa by AI4Bharat, CC BY 4.0 (Varadhan, Sankar, Raju, Khapra, Interspeech 2024)
- Nepali voice: [Piper ne_NP chitwan](https://huggingface.co/rhasspy/piper-voices), CC0
- Letters: Hind and Hind Siliguri by Indian Type Foundry, SIL Open Font License 1.1
- Test words, not part of the app: Speech Commands by Google, CC BY 4.0
- Pictures and sounds: made with code for this project, see `art` and `scripts`

The code is under the [MIT licence](LICENSE).
