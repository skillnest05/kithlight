import { Demo } from '../../components/demo.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'Try the demo',
  'Try Kithlight with a made-up family: the tablet of the person, the phone of the family and the page of the health worker. No account needed.',
  '/demo',
);
/** Asks for the landscape of this time of the day at once, before the rest of the page is ready. */
const early = `var h=new Date().getHours();new Image().src='/scenes/land-'+(h<5||h>20?'night':h<12?'morning':h<17?'day':'evening')+'.webp'`;
export default function Page() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: early }} />
      <Demo />
    </>
  );
}
