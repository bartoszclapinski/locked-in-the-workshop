// Player-facing phone texts. Polish is shown; the format and language choice come with S-29.
const pl = {
  title: 'Zamknięci w Warsztacie',
  connecting: 'Łączenie…',
  connected: 'Połączono',
  disconnected: 'Brak połączenia – próbuję ponownie…',
  phoneLabel: (n: number) => `Telefon ${n}`,
  ping: 'Ping',
  rtt: (ms: number) => `Odpowiedź: ${ms} ms`,
};

const en: typeof pl = {
  title: 'Locked in the Workshop',
  connecting: 'Connecting…',
  connected: 'Connected',
  disconnected: 'No connection – retrying…',
  phoneLabel: (n: number) => `Phone ${n}`,
  ping: 'Ping',
  rtt: (ms: number) => `Response: ${ms} ms`,
};

export const strings = { pl, en };
export const t = strings.pl;
