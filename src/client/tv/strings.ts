// Player-facing TV texts. Polish is shown; the format and language choice come with S-29.
const pl = {
  title: 'Zamknięci w Warsztacie',
  connecting: 'Łączenie z serwerem…',
  connected: 'Połączono z serwerem',
  disconnected: 'Brak połączenia z serwerem',
  reconnecting: 'Ponowne łączenie…',
  phones: (n: number) => `Połączone telefony: ${n}`,
  pinged: (n: number) => `Telefon ${n}: ping!`,
};

const en: typeof pl = {
  title: 'Locked in the Workshop',
  connecting: 'Connecting to the server…',
  connected: 'Connected to the server',
  disconnected: 'No connection to the server',
  reconnecting: 'Reconnecting…',
  phones: (n: number) => `Connected phones: ${n}`,
  pinged: (n: number) => `Phone ${n}: ping!`,
};

export const strings = { pl, en };
export const t = strings.pl;
