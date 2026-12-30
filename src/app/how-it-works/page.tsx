import { Frame } from '../../components/site/frame.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'How it works',
  'How Kithlight chooses each step, speaks and listens in any language, works without internet, and what was measured and what was not.',
  '/how-it-works',
);

export default function Page() {
  return (
    <Frame>
      <article className="wide text">
        <h1>How it works</h1>
        <p>
          Kithlight runs in the browser of a tablet, phone or computer. The person sees four large
          pictures. The family looks after everything else from their own phone.
        </p>

        <h2>The games fit themselves to the person</h2>
        <p>
          For each activity, Kithlight keeps an estimate of what the person can do today and
          corrects it after every answer. It then picks the step, from 1 to 8, where about eight of
          ten answers should go well. After a miss the next question is easier. When answers get
          slower and miss more often, the visit ends early and kindly.
        </p>
        <p>
          Names and faces come back after growing pauses: after minutes, then hours, then days. This
          is called spaced retrieval. A face that was missed comes back soon. The family sees the
          reason for every step in plain words.
        </p>
        <p>All of this is worked out on the device. No answer is sent anywhere to be judged.</p>

        <h2>It speaks in the voice of the family</h2>
        <p>
          A relative reads 59 short sentences aloud, in any language or dialect. From then on
          Kithlight speaks with these recordings. Where a recording is missing, a ready-made voice
          helps out in English, Hindi, Assamese, Bengali and Nepali.
        </p>

        <h2>It listens to five words</h2>
        <p>
          The person says “yes”, “no”, “again”, “stop” and “help” four times each, in their own
          words. Kithlight compares later words with these recordings, on the device. It does not
          understand sentences, and it makes mistakes, so everything also works by touch. Medicine
          counts as taken only after a touch.
        </p>

        <h2>It works without internet</h2>
        <p>
          After the first visit, the app, its pictures and its voices stay on the device. Games,
          reminders and recordings are saved there first. When there is a connection, they are
          locked and sent to the other devices of the family.
        </p>

        <h2>What we measured</h2>
        <p>Each test was run once, and the numbers stand here as they came out.</p>
        <div className="sheet pad">
          <h3>Listening, with recordings of 33 speakers</h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Taught word understood</th>
                <td>90% of 73 words</td>
              </tr>
              <tr>
                <th scope="row">The same with added noise</th>
                <td>77%</td>
              </tr>
              <tr>
                <th scope="row">Taken for a wrong command</th>
                <td>2.7%</td>
              </tr>
              <tr>
                <th scope="row">Other words taken for a command</th>
                <td>
                  25% of 357 words. This is the weak side: talk in the room can set something off.
                </td>
              </tr>
            </tbody>
          </table>
          <p className="soft">
            English words from a public collection, not the voices of old people. These speakers
            were not used for setting it up.
          </p>
        </div>
        <div className="sheet pad">
          <h3>Fitting the games, with 300 made-up people</h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Answers that went well</th>
                <td>82%, the aim is 80%</td>
              </tr>
              <tr>
                <th scope="row">The same step for everyone</th>
                <td>76%, but only 47% of the people were between 7 and 9 of 10</td>
              </tr>
              <tr>
                <th scope="row">A simple rule: up after three right, down after a miss</th>
                <td>
                  82%, so our model is not better in this. It is there to give reasons and to
                  compare weeks.
                </td>
              </tr>
              <tr>
                <th scope="row">Unchanged weeks marked as “clearly less”</th>
                <td>0.3%</td>
              </tr>
              <tr>
                <th scope="row">Drops that were noticed</th>
                <td>29% of small, 88% of middle and 99% of large ones</td>
              </tr>
            </tbody>
          </table>
          <p className="soft">
            Made up by a computer, so this shows that the method works as meant. It does not show
            that it helps anyone.
          </p>
        </div>

        <h2>What we do not know, and what Kithlight cannot do</h2>
        <ul>
          <li>
            It is not a medical product. It does not treat, slow down or detect dementia, and we do
            not claim that it improves memory in daily life.
          </li>
          <li>No person with dementia has tried it yet.</li>
          <li>
            The Hindi, Assamese, Bengali and Nepali words were not checked by native speakers yet,
            and the ready-made voices can sound unnatural.
          </li>
          <li>
            A web page cannot ring reliably when it is closed. Keep the tablet open on its clock,
            and save important reminders in the calendar of a phone too.
          </li>
          <li>Never rely on Kithlight alone for medicine or in an emergency.</li>
          <li>
            A loved voice comforts many people, and upsets some. Please watch how the person reacts.
          </li>
          <li>
            If every device and the family key are lost, nobody can open the data again, not even
            we.
          </li>
          <li>This page and the privacy page are only in English.</li>
        </ul>

        <h2>What research says</h2>
        <p>
          A <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9891430">Cochrane review from 2023</a>{' '}
          found that activities for the mind, done together, had small benefits for thinking and
          mood in mild to moderate dementia. A{' '}
          <a href="https://pubmed.ncbi.nlm.nih.gov/21229436/">review of spaced retrieval</a> looks
          at practising names and habits with growing pauses. For recorded voices of relatives, the{' '}
          <a href="https://www.cochrane.org/evidence/CD011882_simulated-presence-therapy-dementia">
            evidence is too weak to say
          </a>
          . These studies did not test Kithlight.
        </p>

        <h2>Who made the parts</h2>
        <ul>
          <li>
            English, Hindi, Assamese and Bengali voices: made with{' '}
            <a href="https://huggingface.co/sulabhkatiyar">indic-tiny-tts by Sulabh Katiyar</a> (CC
            BY 4.0), trained on Rasa by AI4Bharat (CC BY 4.0).
          </li>
          <li>
            Nepali voice:{' '}
            <a href="https://huggingface.co/rhasspy/piper-voices">Piper, ne_NP chitwan</a> (CC0).
          </li>
          <li>Letters: Hind and Hind Siliguri by Indian Type Foundry (SIL Open Font License).</li>
          <li>Test words: Speech Commands by Google (CC BY 4.0). They are not part of the app.</li>
          <li>Pictures and sounds: made for Kithlight.</li>
        </ul>
      </article>
    </Frame>
  );
}
