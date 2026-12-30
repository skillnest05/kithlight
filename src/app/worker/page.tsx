import { WorkerApp } from '../../components/worker.tsx';
import { pageMeta } from '../../components/site/meta.ts';

export const metadata = pageMeta(
  'For health workers',
  'See games, reminders and notes of the people you care for, with a code from the family. Works on a phone and without internet.',
  '/worker',
);
export default function Page() {
  return <WorkerApp />;
}
