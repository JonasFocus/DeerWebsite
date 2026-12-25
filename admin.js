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
    li.append(contact,text('time',date.format(new Date(item.created_at))),text('span',item.spots+(item.spots===1?' spot':' spots')));
    list.append(li);
  }
  el('empty').hidden = !!list.childElementCount;
  el('empty').textContent = entries.length ? 'No matching entries.' : 'No entries yet.';
}

function lock() {
  clearTimeout(expiry);
  entries = [];
  el('entries').replaceChildren();
  el('search').value = el('pin').value = '';
  el('dashboard').hidden = el('logout').hidden = true;
  el('login').hidden = false;
}
async function request(action) {
  el('notice').textContent = '';
  const buttons = document.querySelectorAll('button');
  buttons.forEach(button => button.disabled = true);
  if (action==='logout') lock();
  try {
    const response = await fetch('/api/raffle',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,pin:action==='login'?el('pin').value:undefined}),signal:AbortSignal.timeout(15000)});
    const data = await response.json();
    if (!response.ok) {
      lock();
      if (response.status!==401 || action!=='list') el('notice').textContent = data.error;
      return;
    }
    if (action==='logout') return;
    el('pin').value = '';
    el('dashboard').hidden = el('logout').hidden = false;
    el('login').hidden = true;
    entries = data.entries;
    const used = entries.reduce((sum,row)=>sum+row.spots,0);
    el('used').textContent = document.querySelector('progress').value = used;
    el('left').textContent = 126-used;
    el('people').textContent = entries.length;
    render();
    clearTimeout(expiry);
    expiry = setTimeout(lock,Math.max(0,data.expires-Date.now()));
  } catch {
    lock();
    el('notice').textContent = action==='logout' ? 'Sign-out couldn’t be verified. Check your connection.' : 'Check your connection and try again.';
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}
el('login').onsubmit = e => { e.preventDefault(); request('login'); };
el('logout').onclick = () => request('logout');
el('refresh').onclick = () => request('list');
el('search').oninput = render;
window.addEventListener('pagehide',lock);
window.addEventListener('pageshow',()=>request('list'));
