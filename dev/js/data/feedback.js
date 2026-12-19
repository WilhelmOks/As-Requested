// The feedback form: the kinds of report it offers, where it sends them, and how screenshots are
// shrunk on the way.

/**
 * Where reports are sent: the relay in relay/feedback.gs, at the address Google gives it as a web
 * app. Empty until the relay is set up (relay/README.md says how); sending then fails saying so.
 */
export const relayUrl = 'https://script.google.com/macros/s/AKfycbyO_y3NYS2t7LNL0fIWtemRuNR-sPRih-MjDXIFqQRqC_PkZrvA8qMjwBI4AlK6NaQv/exec';

/**
 * The kinds of report the form offers, first chosen to begin with. The relay files each under a
 * label of its own, and refuses a kind it has none for.
 * @type {{ id: string, label: import('../lang.js').Localized }[]}
 */
export const feedbackKinds = [
  { id: 'bug', label: { en: 'Bug', de: 'Fehler' } },
  { id: 'idea', label: { en: 'Feedback or idea', de: 'Feedback oder Idee' } },
];

/** The kind of report an error is filed as when it is reported from the line that shows it. */
export const errorKind = 'bug';

/**
 * The longest side a screenshot is shrunk to before it is sent, in pixels. Larger keeps small
 * writing legible; smaller sends faster and fills the repository more slowly.
 */
export const screenshotMaxSide = 1600;

/** How well a screenshot is kept when it is stored as a JPEG, from nothing to perfect. */
export const screenshotQuality = 0.8;
