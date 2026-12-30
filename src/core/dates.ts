const two = (n: number) => String(n).padStart(2, '0');
/** Days and times on the clock of the person, never of a server. */
export const dayOf = (at: number | Date): string => {
  const date = new Date(at);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};
export const timeOf = (at: number | Date): string => {
  const date = new Date(at);
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
};
export const slotTime = (slot: string): number => new Date(`${slot}:00`).getTime();
export const addDays = (day: string, days: number): string => {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + days);
  return dayOf(date);
};
export const weekday = (day: string): number => new Date(`${day}T12:00:00`).getDay();

export type PartOfDay = 'morning' | 'day' | 'evening' | 'night';
export const partOfDay = (at: number | Date): PartOfDay => {
  const hour = new Date(at).getHours();
  if (hour < 5 || hour >= 21) return 'night';
  if (hour < 12) return 'morning';
  return hour < 17 ? 'day' : 'evening';
};
