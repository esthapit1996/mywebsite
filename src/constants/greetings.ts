// The random greetings (i18n keys login.greeting1 to login.greetingN). One is picked each time the
// login page or the app header loads. Adding one means adding its text to every language and
// raising GREETING_COUNT.
const GREETING_COUNT = 20;

export const GREETING_KEYS = Array.from({ length: GREETING_COUNT }, (_, i) => `login.greeting${i + 1}`);

export const randomGreetingKey = (): string => GREETING_KEYS[Math.floor(Math.random() * GREETING_KEYS.length)];
