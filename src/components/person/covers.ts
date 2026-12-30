import type { Activity } from '../../core/events.ts';

/** The picture that stands for each activity. */
export const COVERS: Record<Activity, string> = {
  faces: 'face:rohan',
  pairs: 'thing:umbrella',
  find: 'thing:elephant',
  morning: 'thing:sun',
  pattern: 'thing:cloth',
  which: 'thing:bell',
  talk: 'thing:radio',
};
