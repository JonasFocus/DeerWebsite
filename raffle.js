'use strict';

const byId = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const config = window.HUNT;
const count = 126;
const stream = /^https?:\/\//i.test(config.liveUrl) ? config.liveUrl : '';
const assignAt = Date.parse(config.assignAt);
const drawAt = Date.parse(config.drawAt);
const central = options => new Intl.DateTimeFormat('en-US', {timeZone:'America/Chicago', ...options});
const dayLabel = central({weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(drawAt);
const shortLabel = central({month:'short', day:'numeric'}).format(drawAt);
const timeLabel = when => central({hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(when).replace(':00', '');
const hour = timeLabel(drawAt);
const eventLabel = (when, weekday) => central({weekday, month:'long', day:'numeric'}).format(when) + ' at ' + timeLabel(when);
const assignment = eventLabel(assignAt, 'long');
const drawing = eventLabel(drawAt, 'long');
const dateFormat = central({year:'numeric', month:'2-digit', day:'2-digit'});
const dateKey = time => {
  const [month, day, year] = dateFormat.format(time).split('/');
  return year + '-' + month + '-' + day;
};
const drawDay = dateKey(drawAt);

const actions = all('[data-event]');
const extras = new URLSearchParams(location.search);
// To preview another phase locally, append ?now=2027-01-07T10:00:00-06:00.
const preview = Date.parse(extras.get('now'));
const offset = Number.isFinite(preview) ? preview - Date.now() : 0;

function setActions(title, href) {
  for (const action of actions) {
    action.querySelector('strong').textContent = title;
    action.href = href;
    if (href === '#claim' || href === '#numbers') action.setAttribute('aria-haspopup', 'dialog');
    else action.removeAttribute('aria-haspopup');
  }
}

function setupCalendar() {
  const utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const tomorrow = new Date(Date.parse(drawDay + 'T00:00:00Z') + 86400000);
  const dates = config.hourConfirmed
    ? [utc(drawAt), utc(drawAt + 3600000)]
    : [drawDay.replaceAll('-', ''), utc(tomorrow).slice(0, 8)];
  const title = 'Live drawing: Triplett Ranch fallow hunt';
  const info = 'Number assignment on ' + assignment + '. Pay the amount that matches your assigned number before the drawing. Join us live to see who wins the hunt.' +
    (stream ? ' ' + stream : '');
  byId('event-day').textContent = dayLabel;
  byId('event-time').textContent = config.hourConfirmed ? hour :
    'The start time will be announced here. This saves an all-day reminder.';
  byId('gcal').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action:'TEMPLATE', text:title, dates:dates.join('/'), details:info
  });

  const kind = config.hourConfirmed ? '' : ';VALUE=DATE';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Triplett Ranch//Fallow Hunt//EN',
    'BEGIN:VEVENT', 'UID:fallow-drawing-2027@hunt.invalid', 'DTSTAMP:' + utc(Date.now()),
    'DTSTART' + kind + ':' + dates[0], 'DTEND' + kind + ':' + dates[1],
    'SUMMARY:' + title,
    'DESCRIPTION:' + info.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n'),
    'END:VEVENT', 'END:VCALENDAR', ''
  ].map(line => line.replace(/(.{73})(?=.)/g, '$1\r\n ')).join('\r\n');
  byId('ics').href = URL.createObjectURL(new Blob([ics], {type:'text/calendar;charset=utf-8'}));
  byId('reminder').onclick = () => byId('calendar').showModal();
}

function celebrate(dialog) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  dialog.append(layer);
  const colors = ['#674aff', '#ffbc43', '#ff799e', '#38ccc0', '#ab89ff'];
  const flights = [];
  for (let i = 0; i < Math.min(150, innerWidth / 4); i++) {
    const piece = document.createElement('i');
    piece.style.background = colors[i % colors.length];
    layer.append(piece);
    const left = i % 2 === 0;
    const reach = 12 + Math.random() * 62;
    const height = 48 + Math.random() * 46;
    const frames = Array.from({length: 31}, (_, j) => {
      const t = j / 30;
      const x = reach * (1 - (1 - t) ** 3);
      const y = 76 - height * 4 * t * (1 - t) + 36 * t * t;
      return {
        transform: `translate(${left ? x : 100 - x}vw, ${y}vh) rotate(${i * 37 + t * 600}deg) rotateX(${t * 920}deg)`,
        opacity: Math.min(1, (1 - t) * 4)
      };
    });
    flights.push(piece.animate(frames, {
      delay: Math.random() * 180, duration: 1450 + Math.random() * 800, fill: 'both'
    }).finished);
  }
  Promise.allSettled(flights).then(() => layer.remove());
}


function setupEntry() {
  const entry = byId('entry');
  const review = byId('review');
  const spots = byId('spots');
  const contact = byId('contact');
  function update() {
    const number = spots.valueAsNumber;
    byId('spot-count').value = spots.value;
    byId('less').disabled = number === +spots.min;
    byId('more').disabled = number === +spots.max;
    spots.style.setProperty('--filled', (number - spots.min) / Math.max(1, spots.max - spots.min) * 100 + '%');
    spots.setAttribute('aria-valuetext', number + (number === 1 ? ' spot' : ' spots'));
  }
  spots.oninput = update;
  byId('more').onclick = () => { spots.stepUp(); update(); };
  byId('less').onclick = () => { spots.stepDown(); update(); };
  update();
  contact.oninput = () => contact.setCustomValidity('');
  entry.onsubmit = event => {
    event.preventDefault();
    const digits = contact.value.replace(/\D/g, '');
    if (!/^1?\d{10}$/.test(digits) || /[^0-9+(). \-]/.test(contact.value)) {
      contact.setCustomValidity('Enter a 10-digit phone number.');
      contact.reportValidity();
      return;
    }
    byId('review-name').textContent = byId('entrant').value.trim();
    byId('review-phone').textContent = contact.value;
    byId('review-spots').textContent = spots.value;
    entry.hidden = true;
    review.hidden = false;
    review.querySelector('h3').focus();
  };
  const dialog = byId('claim');
  const confirmed = byId('confirmed');
  const head = dialog.querySelector('.claim-head');
  const confirm = byId('confirm');
  const error = byId('claim-error');
  const close = dialog.querySelector('.round');
  let requestId;
  function capacity(left) {
    if (!Number.isInteger(left) || left < 0 || phase !== 'before') return;
    if (!left) {
      config.spotsFull = true;
      showPhase(phase);
      return;
    }
    spots.max = Math.min(25, left);
    spots.disabled = left === 1;
    dialog.querySelector('.scale span:last-child').textContent = spots.max;
    update();
  }
  fetch('/api/raffle').then(r => r.json()).then(data => capacity(data.left)).catch(() => {});
  dialog.oncancel = event => { if (confirm.disabled) event.preventDefault(); };
  confirm.onclick = async () => {
    const quantity = Number(byId('review-spots').textContent);
    requestId ||= crypto.randomUUID();
    confirm.disabled = close.disabled = byId('edit').disabled = true;
    confirm.textContent = 'Confirming…';
    error.textContent = '';
    try {
      const response = await fetch('/api/raffle', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'claim',id:requestId,name:byId('entrant').value.trim(),phone:contact.value,spots:quantity}),
        signal:AbortSignal.timeout(18000)
      });
      const data = await response.json();
      if (!dialog.open) return;
      if (!response.ok) {
        error.textContent = data.error || 'Please try again.';
        capacity(data.left);
        confirm.hidden = data.left === 0;
        return;
      }
      capacity(data.left);
    } catch {
      error.textContent = 'We couldn’t verify your request. Please try again.';
      return;
    } finally {
      confirm.disabled = close.disabled = byId('edit').disabled = false;
      confirm.textContent = 'Confirm My Spots';
    }
    byId('confirmed-title').querySelector('span').textContent =
      quantity + (quantity === 1 ? ' spot' : ' spots');
    byId('number-label').textContent = quantity === 1 ? 'number' : 'numbers';
    byId('confirmed-assignment').textContent = assignment;
    byId('confirmed-date').textContent = drawing;
    review.hidden = head.hidden = true;
    confirmed.hidden = false;
    dialog.setAttribute('aria-labelledby', 'confirmed-title');
    byId('confirmed-title').focus();
    celebrate(dialog);
  };
  byId('done').onclick = () => dialog.close();
  byId('edit').onclick = () => {
    error.textContent = '';
    entry.hidden = false;
    review.hidden = true;
    byId('entrant').focus();
  };
  dialog.onclose = () => {
    dialog.querySelector('.confetti')?.remove();
    dialog.setAttribute('aria-labelledby', 'claim-title');
    confirmed.hidden = true;
    head.hidden = false;
    requestId = null;
    error.textContent = '';
    entry.reset();
    contact.setCustomValidity('');
    update();
    entry.hidden = false;
    review.hidden = true;
    review.querySelectorAll('dd').forEach(field => field.textContent = '');
  };
  for (const action of actions) {
    action.addEventListener('click', event => {
      if (action.getAttribute('href') !== '#claim') return;
      event.preventDefault();
      byId('claim').showModal();
    });
  }
}

function showPhase(phase) {
  const before = phase === 'before' || phase === 'assigned';
  const today = phase === 'today';
  byId('lookup').hidden = phase === 'before';
  byId('lookup-hint').textContent = phase === 'before'
    ? 'Your numbers will be ready on ' + assignment + '. You don’t need to be present. Come back then with the phone number you used to sign up.'
    : 'Enter the phone number you used to claim your spots.';
  const date = byId('date');
  date.dateTime = config.hourConfirmed ? config.drawAt : drawDay;
  date.textContent = dayLabel + (config.hourConfirmed ? ' at ' + hour : '');
  byId('short-date').textContent = central({month:'long', day:'numeric'}).format(drawAt);
  byId('schedule').textContent = 'Numbers are assigned on ' + assignment + '. The live drawing is on ' + drawing + '.';
  if (before) {
    byId('date-label').textContent = 'Live ' + shortLabel;
    if (config.hourConfirmed) {
      byId('timer-title').textContent = byId('note-title').textContent = 'Live drawing in';
      byId('units').setAttribute('aria-label', 'Time until the drawing');
    }
    byId('closing-title').textContent = 'Join us on ' + eventLabel(drawAt);
    if (phase === 'assigned' || config.spotsFull) {
      if (phase === 'assigned') byId('claim').close();
      const closed = phase === 'assigned' ? 'Entries are closed' : 'All 126 spots claimed';
      document.querySelector('.masthead p').textContent = closed;
      byId('intro').textContent = (phase === 'assigned' ? 'Enter the phone number you used to sign up to see your numbers and total.' : 'Numbers are assigned on ' + assignment + '.') + ' Watch the live drawing on ' + drawing + '.';
      byId('claim-help').textContent = closed + '.';
      if (phase === 'assigned') {
        setActions('Check My Number', '#numbers');
        byId('closing-copy').textContent = 'Check all your numbers with the phone number you used to sign up.';
      } else setActions('Drawing details', '#clock');
    } else {
      byId('assign-day').textContent = eventLabel(assignAt);
      byId('draw-day').textContent = eventLabel(drawAt);
      setActions('Claim my spot', '#claim');
    }
    return;
  }

  byId('claim').close();
  document.querySelector('.masthead p').textContent = 'Entries are closed';
  byId('reminder').hidden = true;
  byId('claim-help').textContent = 'Entries have closed for this drawing.';
  byId('calendar').close();
  for (const timer of all('.mini, #timer-title, #units')) timer.hidden = true;
  const status = today ? (config.hourConfirmed && stream ? 'The live drawing is underway' : 'The drawing is today') :
    'The drawing date has passed';
  byId('note-title').textContent = byId('announcement').textContent = status;
  byId('announcement').hidden = false;
  byId('date-label').textContent = today ? 'Today' : shortLabel;
  byId('closing-title').textContent = status;
  byId('intro').textContent = today ? 'Have your number handy. We’re drawing the winner of the $8,000 hunt today.' :
    'Thanks to everyone who took part in the Triplett Ranch fallow raffle.';
  if (today && stream) {
    byId('closing-copy').textContent = 'Join us live to see who wins the hunt.';
    setActions('Watch the drawing', stream);
  } else {
    byId('closing-copy').textContent = today ? 'Check back here for updates on the live drawing.' :
      'Thanks to all 126 participants.';
    if (config.phone) setActions('Call about the drawing', 'tel:' + config.phone.replace(/[^+\d]/g, ''));
    else setActions('How the raffle works', '#prices');
  }
}

let phase = '';
const unitFields = ['days','hours','minutes','seconds'].map(key => all('[data-unit="' + key + '"]'));
function tick() {
  const now = Date.now() + offset;
  const left = Math.max(0, Math.ceil((drawAt - now) / 1000));
  const next = now < assignAt ? 'before' : left ? 'assigned' : dateKey(now) === drawDay ? 'today' : 'after';
  if (phase !== next) {
    phase = next;
    showPhase(phase);
  }
  const showLink = phase !== 'assigned' && dateKey(now) >= dateKey(assignAt);
  for (const link of checkLinks) if (link.hidden === showLink) link.hidden = !showLink;
  if (left) {
    const values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
    unitFields.forEach((fields, i) => {
      const value = String(values[i]).padStart(2, '0');
      for (const field of fields) if (field.textContent !== value) field.textContent = value;
    });
    setTimeout(tick, 1005 - (now % 1000));
  } else if (phase === 'today') {
    setTimeout(tick, 60005 - (now % 60000));
  }
}

// Keep the illustrative pricing tool separate from the published results.
const bars = byId('bars');
const slider = byId('n');
const columns = Array.from({length:count}, (_, index) => {
  const bar = document.createElement('i');
  bar.style.height = (index + 1) / count * 100 + '%';
  bars.append(bar);
  return bar;
});
function updatePrice() {
  const price = slider.valueAsNumber;
  slider.setAttribute('aria-valuetext', '$' + price);
  byId('amt').value = '$' + price;
  byId('say').textContent = 'If you get number ' + price + ', you pay $' + price + '.';
  columns.forEach((column, i) => {
    column.className = i + 1 === price ? 'at' : i < price ? 'on' : '';
  });
}
function scrub(event) {
  const bounds = bars.getBoundingClientRect();
  slider.value = Math.ceil((event.clientX - bounds.left) * count / bounds.width);
  updatePrice();
}
bars.addEventListener('pointerdown', event => {
  bars.setPointerCapture(event.pointerId);
  scrub(event);
});
bars.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' || bars.hasPointerCapture(event.pointerId)) scrub(event);
});
slider.addEventListener('input', updatePrice);
updatePrice();

const checkLinks = all('.check-link');
const numbersDialog = byId('numbers');
const lookup = byId('lookup');
const phoneField = byId('lookup-phone');
const output = byId('lookup-result');
const submitLookup = lookup.querySelector('button');
let pending;
for (const link of [...checkLinks, ...actions]) {
  link.addEventListener('click', event => {
    if (!checkLinks.includes(link) && link.getAttribute('href') !== '#numbers') return;
    event.preventDefault();
    numbersDialog.showModal();
  });
}
function resetLookup() {
  pending?.abort();
  pending = null;
  output.replaceChildren();
  submitLookup.disabled = false;
}
numbersDialog.onclose = () => { resetLookup(); lookup.reset(); };
phoneField.oninput = resetLookup;
lookup.onsubmit = async event => {
  event.preventDefault();
  resetLookup();
  if (!/^1?\d{10}$/.test(phoneField.value.replace(/[ +().-]/g,''))) {
    output.textContent = 'Enter a 10-digit phone number.';
    return;
  }
  const request = pending = new AbortController();
  submitLookup.disabled = true;
  output.textContent = 'Looking up your spots…';
  const timeout = setTimeout(() => request.abort(), 15000);
  try {
    const response = await fetch('/api/raffle', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'lookup',phone:phoneField.value}), signal:request.signal
    });
    const data = await response.json();
    if (pending !== request) return;
    if (!response.ok) {
      output.textContent = data.error || 'Please try again.';
      return;
    }
    const chips = document.createElement('div');
    for (const number of data.numbers) {
      const chip = document.createElement('b');
      chip.textContent = '#' + number;
      chips.append(chip);
    }
    const total = document.createElement('strong');
    total.textContent = 'Total · $' + data.numbers.reduce((sum,n)=>sum+n,0);
    output.replaceChildren(data.numbers.length === 1 ? 'Your number' : 'Your numbers', chips, total);
    output.scrollIntoView({block:'nearest'});
  } catch {
    if (pending === request) output.textContent = 'Couldn’t check your numbers. Please try again.';
  } finally {
    clearTimeout(timeout);
    if (pending === request) submitLookup.disabled = false;
  }
};

setupCalendar();
setupEntry();
tick();

// The prints and their enlarged versions use the same order and alt text.
const prints = all('.photo');
const gallery = byId('gallery');
let selected = 0;
function showPhoto(index) {
  selected = (index + prints.length) % prints.length;
  const print = prints[selected];
  const image = print.querySelector('img');
  byId('large-photo').src = image.src.replace('-sm.webp', '.webp');
  byId('large-photo').alt = image.alt;
  byId('caption').textContent = print.getAttribute('aria-label').replace('View photograph by ', 'Photo by ');
}
prints.forEach((print, index) => print.addEventListener('click', () => {
  showPhoto(index);
  gallery.showModal();
}));
byId('next').onclick = () => showPhoto(selected + 1);
byId('prev').onclick = () => showPhoto(selected - 1);
gallery.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(selected - 1);
  if (event.key === 'ArrowRight') showPhoto(selected + 1);
});
byId('credits').onclick = () => byId('photos').showModal();
for (const dialog of all('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog || dialog.querySelector('#confirm:disabled')) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

// Play each lower section once, including the prints when they start below the fold.
if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const fan = document.querySelector('.fan');
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (!isIntersecting || intersectionRatio < 0.08) continue;
      reveal.unobserve(target);
      if (window.scrollY < 30) {
        const cue = target === fan ? 840 : 1180;
        target.style.setProperty('--lead', Math.max(0, cue - performance.now()) + 'ms');
      }
      target.classList.add('enter');
    }
  }, {threshold:0.08});
  // Keyboard users can jump straight to an action without waiting for its entrance.
  document.addEventListener('focusin', event => {
    if (!event.target.matches(':focus-visible')) return;
    event.target.closest('.hero, .enter')?.classList.add('skip-intro');
  });
  const targets = all('.fan, .facts a, .drawing, #prices > *, .questions > *, .closing, footer');
  for (const target of targets) {
    if (target.matches('.facts a')) {
      const index = Array.from(target.parentElement.children).indexOf(target);
      target.style.setProperty('--delay', (index % 5) * 42 + 'ms');
    }
    reveal.observe(target);
  }
}
