import { Frame } from '../../components/site/frame.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'Privacy',
  'What stays on your device, what is locked before it is sent, what our server can see, and how to delete everything.',
  '/privacy',
);

export default function Page() {
  return (
    <Frame>
      <article className="wide text">
        <h1>Privacy</h1>
        <p>
          In short: names, photos, voices, reminders and results are locked on your device before
          they are sent. Only your family has the key. We cannot open them, and there is no
          advertising, no tracking and no cookie.
        </p>

        <h2>What stays on the device</h2>
        <p>
          Everything is first saved in the browser of the device, so that it works without internet.
          There it is protected only as well as the device itself, so please use a screen lock on
          phones. What the microphone hears while Kithlight listens is compared at once and never
          saved or sent. Only what you record yourself is kept.
        </p>

        <h2>What is sent, and what our server sees</h2>
        <p>
          When a connection is there, the devices of a family share what is new through our server.
          Before that, each part is locked with AES-256. The server keeps only locked boxes. It can
          see:
        </p>
        <ul>
          <li>a random number for the family, and when its devices were last in touch</li>
          <li>
            how many boxes there are, how large they are, and whether a health worker may open them
          </li>
          <li>
            the times of the reminders of the next days, without what they are for, so that it can
            wake a phone
          </li>
          <li>
            the address that a browser gives for messages, if you turn them on, and the language for
            them
          </li>
          <li>for one hour, a scrambled form of the internet address, to stop misuse</li>
        </ul>
        <p>
          Messages on a phone pass through the service of its browser, for example Google, Mozilla
          or Apple. They hold no name and no medicine.
        </p>

        <h2>The family key</h2>
        <p>
          Whoever has the family key can see and change everything. Please write it down and share
          it only within the family. We cannot make a new one. If a key falls into wrong hands, save
          the data, delete the family and begin a new one.
        </p>

        <h2>Health workers</h2>
        <p>
          A code from the family opens what you call the person, games, reminders and notes, and
          lets the health worker add notes. It does not open photos, voices or messages. It ends
          after the time you choose, at most 90 days, or when you end it. What a health worker has
          already seen or printed cannot be taken back.
        </p>

        <h2>Consent</h2>
        <p>
          Please explain to the person what Kithlight does and ask whether they like it, as often as
          needed. If they cannot decide this, their lawful guardian decides for them. Ask relatives
          too before you add their photo or voice.
        </p>

        <h2>Save and delete</h2>
        <p>
          In the settings you can save all data as a file, remove it from one device, or delete
          everything everywhere. Deleting takes effect on the server at once. Other devices keep
          their own copy until it is removed there. A family that nobody used for two years is
          deleted by itself.
        </p>

        <h2>Who keeps the server</h2>
        <p>
          Kithlight is made by <a href="https://skillnest-beige.vercel.app">SKILLNEST</a>. The site
          runs at Vercel, and the locked boxes are kept in a MongoDB Atlas database. Vercel sees the
          internet address of every visit, as any website does. Questions can be sent through the
          SKILLNEST website.
        </p>
      </article>
    </Frame>
  );
}
