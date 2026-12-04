// Copy to content.js (git-ignored) and fill in. The relay sends it to the page after the room
// key is checked, so personal details never sit in this public repo. Any field left out keeps the
// page's built-in default. `{other}` in a dare becomes the other person's name.

export const CONTENT = {
  letter: ['First paragraph of the letter.', 'Second paragraph.'],
  rounds: [{ name: 'Light', questions: ['A question?'] }],
  pairs: [['This', 'That']],
  dares: [{ label: 'Sing', text: 'Sing {other} one line of a song.' }],
  plans: [{ icon: '☕', text: 'Coffee and a long talk' }],
  noLines: ['No', 'Are you sure?'],
  quiz: [{ q: 'A question about her?', options: ['A', 'B', 'C'], answer: 0 }],
};
