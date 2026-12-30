import { Demo } from '../../components/demo.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'Try the demo',
  'Try Kithlight with a made-up family: the tablet of the person, the phone of the family and the page of the health worker. No account needed.',
  '/demo',
);
export default function Page() {
  return <Demo />;
}
