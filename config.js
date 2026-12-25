// Everything that may change before the drawing lives here.
const huntSettings = {
  // The moment the countdown reaches zero. -06:00 is Central Time in January.
  drawAt: "2027-01-01T00:00:00-06:00",

  // false: the page counts to the start of New Year's Day and shows no hour.
  // true:  drawAt is the real start time, and the page and calendar event show it.
  hourConfirmed: false,

  spotsFull: false,

  // Link to the stream (YouTube, Facebook, Zoom). Empty until there is one.
  liveUrl: "",

  // Number for questions on the day. Leave empty unless someone has agreed to answer it.
  phone: "",

  // Optional before the live event. Paste the assignments copied from draw.html.
  // Position is the claimed spot. Each value is the assigned number and price. [47, 3, 126, ...]
  results: []
};
if (typeof module !== 'undefined') module.exports = huntSettings;
else window.HUNT = huntSettings;
