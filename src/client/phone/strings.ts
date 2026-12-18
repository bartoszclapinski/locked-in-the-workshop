// Player-facing phone texts. Polish is shown; the format and language choice come with S-29.
const pl = {
  title: 'Zamknięci w Warsztacie',
  connecting: 'Łączenie…',
  connected: 'Połączono',
  disconnected: 'Brak połączenia – próbuję ponownie…',
};

const en: typeof pl = {
  title: 'Locked in the Workshop',
  connecting: 'Connecting…',
  connected: 'Connected',
  disconnected: 'No connection – retrying…',
};

export const strings = { pl, en };
export const t = strings.pl;
