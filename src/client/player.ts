let now: HTMLAudioElement | null = null;
/** Plays recordings one after the other on the public pages, one sample at a time. Gives a way to stop. */
export const playFiles = (files: readonly string[], onEnd: () => void): (() => void) => {
  now?.pause();
  const sound = new Audio();
  now = sound;
  const left = [...files];
  const next = () => {
    const file = left.shift();
    if (!file) return onEnd();
    sound.src = file;
    sound.play().catch(onEnd);
  };
  sound.onended = next;
  sound.onpause = () => {
    if (!sound.ended) onEnd();
  };
  next();
  return () => sound.pause();
};
