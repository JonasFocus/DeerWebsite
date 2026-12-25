'use strict';
const el = id => document.getElementById(id);
const date = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'});
let entries = [];
let expiry;
function render() {
  const term = el('search').value.trim().toLowerCase();
  const digits = term.replace(/\D/g,'');
  const list = el('entries');
  list.replaceChildren();
  for (const item of entries) {
    if (!item.name.toLowerCase().includes(term) && !(digits && item.phone.includes(digits))) continue;
    const li = document.createElement('li');
    const text = (tag,value) => {
      const node = document.createElement(tag);
      node.textContent = value;
      return node;
    };
    const contact = document.createElement('div');
    const link = text('a',item.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3'));
    link.href = 'tel:+1'+item.phone;
    contact.append(text('strong',item.name),link);
    if (item.numbers.length) {
      const total = item.numbers.reduce((sum,n)=>sum+n,0);
      contact.append(text('p', item.numbers.map(n=>'#'+n).join(', ')+' · $'+total+' total'));
    }
    li.append(contact,text('time',formatDate(item.created_at)),text('span',item.spots+(item.spots===1?' spot':' spots')));
    list.append(li);
  }
  el('empty').hidden = !!list.childElementCount;
  el('empty').textContent = entries.length ? 'No matching entries.' : 'No entries yet.';
}

const panel = el('panel');
const operation = el('operation');
const formatDate = value => date.format(new Date(value)).replace(':00','').replace(', ', ' at ').replace(/ /g,'\u00a0')+'\u00a0CT';
let state, busy = false, mode, entryId, transition;
let generation = 0;

function controls() {
  for (const button of document.querySelectorAll('button')) button.disabled = busy;
  el('confirm').disabled = busy || (mode==='winner' && !el('agree').checked);
  if (!state) return;
  el('add').disabled = busy || state.closed || state.used>=126;
  el('shuffle').disabled = busy || state.released || !state.used || !!state.winner;
  el('pick').disabled = busy || !state.canDraw || !state.used || !!state.winner;
}

function lock() {
  generation++;
  clearTimeout(expiry);
  clearTimeout(transition);
  panel.close();
  operation.reset();
  state = null;
  entries = [];
  el('entries').replaceChildren();
  for (const id of ['winning-name','winning-time','feedback']) el(id).textContent = '';
  el('search').value = el('pin').value = '';
  el('dashboard').hidden = el('logout').hidden = true;
  el('login').hidden = false;
  busy = false;
  controls();
}

function update(data) {
  el('pin').value = '';
  el('dashboard').hidden = el('logout').hidden = false;
  el('login').hidden = true;
  entries = data.entries;
  const used = entries.reduce((sum,row)=>sum+row.spots,0);
  state = {...data,used};
  el('used').textContent = document.querySelector('progress').value = used;
  el('left').textContent = 126-used;
  el('people').textContent = entries.length;
  const assigned = entries.reduce((sum,row)=>sum+row.numbers.length,0);
  el('timing').textContent = data.winner ? 'Drawing complete' :
    data.canDraw ? 'All assigned spots are eligible for the drawing.' :
    (data.released ? 'Numbers locked. ' : assigned+' of '+used+' spots assigned. Shuffle until '+formatDate(data.assignAt)+'. ')+
      'Winner draw opens '+formatDate(data.drawAt)+'.';
  el('winner').hidden = !data.winner;
  if (data.winner) {
    const winner = entries.find(row=>row.numbers.includes(data.winner.number));
    el('winning-name').textContent = '#'+data.winner.number+' · '+winner.name;
    el('winning-time').textContent = 'Drawn '+formatDate(data.winner.drawn_at);
  }
  render();
  clearTimeout(expiry);
  clearTimeout(transition);
  const remaining = Math.max(0,data.expires-data.now);
  expiry = setTimeout(lock,remaining);
  if (!data.canDraw) {
    const wait = Date.parse(data.released ? data.drawAt : data.assignAt)-data.now;
    if (wait<remaining) transition = setTimeout(()=> {
      if (panel.open) panel.close();
      if (!busy) request('list');
    }, Math.max(0,wait)+250);
  }
}

async function post(action, fields={}) {
  const response = await fetch('/api/raffle',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(15000)});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}

async function request(action, fields={}) {
  if (busy) return;
  if (action==='logout') lock();
  const current = generation;
  busy = true;
  controls();
  el('notice').textContent = el('problem').textContent = el('feedback').textContent = '';
  try {
    let data = await post(action,fields);
    if (current!==generation || action==='logout') return;
    if (action==='add') {
      el('search').value = '';
      panel.close();
      data = await post('list');
      if (current!==generation) return;
      el('feedback').textContent = 'Entry added for '+fields.name+'.';
    }
    if (action==='shuffle') el('feedback').textContent = 'Numbers shuffled and saved.';
    panel.close();
    update(data);
  } catch (error) {
    if (current!==generation) return;
    if (error.status===401) lock();
    if (error.status===401 && action==='list' && !state) return;
    const message = error.status ? error.message : action==='logout' ? 'Could not verify sign-out.' :
      'Couldn’t verify the result. Refresh before trying again.';
    el(panel.open?'problem':'notice').textContent = message;
  } finally {
    if (current===generation) {
      busy = false;
      controls();
    }
  }
}

function openPanel(action) {
  mode = action;
  operation.reset();
  el('problem').textContent = '';
  el('manual').disabled = el('manual').hidden = action!=='add';
  el('agree').disabled = el('consent').hidden = action!=='winner';
  const left = 126-state.used;
  const spots = state.used+(state.used===1?' spot':' spots');
  const people = entries.length+(entries.length===1?' entrant':' entrants');
  const copy = {
    add:['Add an entry', left+(left===1?' spot':' spots')+' available. Up to 25 per phone number.', 'Save entry'],
    shuffle:['Shuffle numbers?', 'Assign a random number from 1 to 126 to each of the '+spots+' across '+people+'. This replaces any previous assignments. Numbers stay private until '+formatDate(state.assignAt)+'.', 'Shuffle & Assign'],
    winner:['Pick a winner?', spots+' across '+people+'. Every spot has an equal chance, including unpaid spots. The winner will be saved immediately.', 'Confirm & Pick Winner']
  };
  [el('panel-title').textContent, el('description').textContent, el('confirm').textContent] = copy[action];
  if (action==='add') {
    entryId = crypto.randomUUID();
    el('spots').max = Math.min(25,left);
  }
  controls();
  panel.showModal();
  if (action!=='add') el('cancel').focus();
}

el('add').onclick = ()=>openPanel('add');
el('shuffle').onclick = ()=>openPanel('shuffle');
el('pick').onclick = ()=>openPanel('winner');
el('agree').onchange = controls;
el('cancel').onclick = ()=>panel.close();
panel.oncancel = e=>{if (busy) e.preventDefault();};
panel.onclose = ()=>operation.reset();
operation.onsubmit = e=>{
  e.preventDefault();
  if (mode==='winner' && !el('agree').checked) return;
  request(mode,mode==='add' ? {
    id:entryId,name:el('customer').value.trim(),phone:el('phone').value,spots:el('spots').valueAsNumber
  } : {confirmed:el('agree').checked});
};
el('login').onsubmit = e => { e.preventDefault(); request('login',{pin:el('pin').value}); };
el('logout').onclick = () => request('logout');
el('refresh').onclick = () => request('list');
el('search').oninput = render;
window.addEventListener('pagehide',lock);
window.addEventListener('pageshow',()=>request('list'));
