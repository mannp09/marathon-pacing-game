// Turning seconds and meters into words, in kilometers or miles.

export const UNITS = {
  km: { id: 'km', meters: 1000, short: 'km', name: 'Kilometers', one: 'Kilometer', height: 1, heightName: 'm' },
  mi: { id: 'mi', meters: 1609.344, short: 'mi', name: 'Miles', one: 'Mile', height: 3.28084, heightName: 'ft' },
};

const two = (n) => String(n).padStart(2, '0');

/** 3:07:05, or 24:09 when under an hour. */
export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(s % 60)}` : `${minutes}:${two(s % 60)}`;
}

/** Hours and minutes, for goals: 3:22, or 0:45. */
export function goalClock(seconds) {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
}

/** 4:47 for a pace held in seconds per meter. */
export const pace = (secondsPerMeter, unit) => clock(secondsPerMeter * unit.meters);

export const distance = (meters, unit, digits = 1) => (meters / unit.meters).toFixed(digits);

export const height = (meters, unit) => Math.round(meters * unit.height);

/** A gap in words a runner would use: "1:12" or "48 s". */
export const gap = (seconds) => (Math.round(Math.abs(seconds)) < 60 ? `${Math.round(Math.abs(seconds))} s` : clock(Math.abs(seconds)));
