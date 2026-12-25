// Everything that may change before the drawing lives here.
const huntSettings = {
  // Registration closes when the organizer assigns numbers. January is CST.
  assignAt: "2027-01-06T17:00:00-06:00",
  drawAt: "2027-01-08T17:00:00-06:00",
  hourConfirmed: true,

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
