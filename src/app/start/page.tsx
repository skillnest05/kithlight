import { Start } from '../../components/start.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'Begin with your family',
  'Begin with a name and a language. No e-mail, no password and nothing to pay.',
  '/start',
);
export default function Page() {
  return <Start />;
}
