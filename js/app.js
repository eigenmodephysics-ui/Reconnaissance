// Reconnaissance: one illustrated concept a day. Views, quiz and spaced recall.
import { config } from '../config.js';
import { CONCEPTS } from './concepts.js';
import { createLocal, wipeLocal } from './local.js';
import { pushSupported, isStandalone, enablePush, disablePush, isOn, testHere } from './push.js';
import { VERSION } from './version.js';

const $=s=>document.querySelector(s), view=$('#view');
const T={phil:'Philosophy',psy:'Psychology',eco:'Economics',sci:'History of science',art:'Art',life:'Nature',math:'Mathematics',lang:'Language'}, GAP=[1,3,7,21,60];
const skin=c=>c.t==='art'?'fine':c.t;   // .art is the drawing itself
const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const plus=(n,b=new Date())=>iso(new Date(b.getFullYear(),b.getMonth(),b.getDate()+n));
const by=id=>CONCEPTS.find(c=>c.id===id);
let P={}, filter='all', more=false, ans=null, timer, mode='new', form=false, signedIn=null, loaded=false, settings={}, state={}, back=null;   // P: id -> {first, box, due, saved}
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let describeError=x=>x?.message||'Something went wrong.', installer=null;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// Chrome offers its install window once: keep it for our own button.
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e;if(location.hash==='#settings'&&loaded)settingsView()});
addEventListener('appinstalled',()=>{installer=null;say('Installed. You will find it with your other apps.');if(location.hash==='#settings'&&loaded)settingsView()});
const say=t=>{const m=$('#msg');m.textContent=t;m.hidden=false;clearTimeout(timer);timer=setTimeout(()=>m.hidden=true,4500)};
function put(id,ch){
  P[id]={...P[id],...ch}; back.set('recon',id,P[id]); report();
}
// What the notification sender needs to know: the next concept and the last day read.
function report(){
  if(!loaded)return;
  const nx=CONCEPTS.find(c=>!read(c.id)), last=Object.values(P).map(x=>x.first||'').sort().pop()||'';
  const s={title:nx?.n||'',hook:nx?.h||'',last};
  if(['title','hook','last'].some(k=>s[k]!==state[k])){state=s;back.set('recon_meta','state',s)}
}
const read=id=>!!P[id]?.first;
const dueList=()=>CONCEPTS.filter(c=>read(c.id)&&(P[c.id].due||'9')<=iso());
function todays(){
  const n=iso(), d=CONCEPTS.filter(c=>P[c.id]?.first===n);
  if(d.length&&!more)return d[d.length-1];
  return CONCEPTS.find(c=>!read(c.id));
}
const art=c=>`<svg class="art" viewBox="0 0 320 300" aria-hidden="true"><rect class="${c.bg}" width="320" height="300"/>${c.art}</svg>`;
const match=(lit,cls='')=>`<svg class="${cls}" viewBox="0 0 9 32" aria-hidden="true">${lit?`<g class="flame"><path d="M4.5-7Q13 2 9.5 8q-5 5-10 0Q-3 2 4.5-7Z" fill="#ffc72c" stroke="#1a1a3e" stroke-width="1.5"/><path d="M4.5 1q4 4 2 7-2 2-4 0-2-3 2-7Z" fill="#d62f21"/></g>`:'<ellipse cx="4.5" cy="5" rx="4.5" ry="5" fill="#d62f21" stroke="#fff" stroke-width="1.3"/>'}<path d="M2.5 10h4v22h-4z" fill="${lit?'#1a1a3e':'#fff'}" stroke="${lit?'#fff':'#1a1a3e'}" stroke-width="1"/></svg>`;
function week(){
  const n=new Date(), m=(n.getDay()+6)%7, days=new Set(Object.values(P).map(x=>x.first)), names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const k=names.filter((_,i)=>days.has(plus(i-m))).length;
  return `<div class="week" role="img" aria-label="${k} of 7 days read this week">${names.map((_,i)=>`<span class="${i===m?'now':''}">${match(days.has(plus(i-m)))}</span>`).join('')}</div>`;
}
const order=c=>{const o=[0,1,2],h=[...c.id].reduce((a,x)=>a+x.charCodeAt(0),0);return [o[h%3],o[(h+1)%3],o[(h+2)%3]]};
function quiz(c,mode){
  const d=ans&&ans.id===c.id&&ans.mode===mode?ans:null;
  return `<h2>${c.q}</h2>${order(c).map(k=>`<button class="opt ${d?(k===0?'good':k===d.k?'bad':''):''}" data-ans="${k}" ${d?'disabled':''}>${c.a[k]}</button>`).join('')}`+
  (d?`<div class="after" id="after" tabindex="-1">${match(d.k===0||mode==='read')}<div><p><b>${d.k===0?'Right.':'Not quite.'}</b> ${c.w}</p>${tail(c,mode)}</div></div>`:'');
}
function tail(c,mode){
  const day=P[c.id]?.due, left=dueList().length, nx=CONCEPTS.find(x=>!read(x.id));
  const when=day===plus(1)?'tomorrow':`in ${Math.round((new Date(day+'T12:00')-new Date(iso()+'T12:00'))/864e5)} days`;
  const again=day>iso()?`<p>This question comes back ${when} in Recall.</p>`:'';
  const add=installer&&!isStandalone()?`<p><button class="link" data-install="1">Install the app on this device</button></p>`:'';
  const ask=mode==='account'&&pushSupported()&&Notification.permission==='default'?`<p><button class="link" data-push="on">Remind me every day</button></p>`:'';
  if(mode==='recall')return again+`<button class="go" data-next="recall">${left?'Next question':'Finish'}</button>`;
  return again+ask+add+(nx?`<button class="go" data-next="more">Read another: ${nx.n}</button>`:`<p>That was the last unread concept.</p>`);
}
function concept(c,back){
  const s=P[c.id]?.saved;
  view.innerHTML=`<article class="${skin(c)}"><div class="hero"><div class="wrap"><div class="top">${back?'<button data-go="collection">Back to collection</button>':`<b>${config.appName}</b>`}${week()}</div>
  <div class="two"><div class="label"><div>${art(c)}</div></div><div><h1>${c.n}</h1><p class="hook">${c.h}</p>
  <div class="under"><span>${T[c.t]}, ${Math.max(2,Math.round((c.body.join(' ')+c.ex+c.no).split(/\s+/).length/130))} min</span><span class="acts"><button data-share="${c.id}"><svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9 14V2M4.5 6 9 1.8 13.5 6M4 10H2v10h14V10h-2" fill="none" stroke="currentColor" stroke-width="2.4"/></svg><span>Share</span></button><button data-save="${c.id}" aria-pressed="${!!s}"><svg viewBox="0 0 18 22" aria-hidden="true"><path d="M2 2h14v18l-7-6-7 6Z" fill="${s?'currentColor':'none'}" stroke="currentColor" stroke-width="2.4"/></svg><span>${s?'Saved':'Save'}</span></button></span></div></div></div></div></div>
  <div class="read wrap">${c.body.map(p=>`<p>${p}</p>`).join('')}<h2>Use it</h2><p>${c.ex}</p><h2>Where it breaks</h2><p>${c.no}</p><p><a href="${c.src[1]}" target="_blank" rel="noopener">Go deeper: ${c.src[0]}</a></p></div>
  <section class="quiz"><div class="wrap" data-quiz="${c.id}" data-mode="read">${quiz(c,'read')}</div></section></article>`;
}
function collection(){
  const F={all:'All',unread:'To read',saved:'Saved',...T}, L=CONCEPTS.filter(c=>filter==='all'||(filter==='saved'?P[c.id]?.saved:filter==='unread'?!read(c.id):c.t===filter));
  view.innerHTML=`<div class="wrap"><div class="head"><h1>Collection</h1><p>${CONCEPTS.filter(c=>read(c.id)).length} of ${CONCEPTS.length} read. Open any of them, in any order.</p></div>
  <div class="chips">${Object.entries(F).map(([k,v])=>`<button data-filter="${k}" aria-pressed="${k===filter}">${v}</button>`).join('')}</div>
  ${L.length?`<div class="grid">${L.map(c=>`<button class="${skin(c)}" data-open="${c.id}"><span class="box">${art(c)}</span><span class="cap"><span>${c.n}</span>${match(read(c.id))}</span></button>`).join('')}</div>`:`<p class="none">${filter==='unread'?'You have read them all.':'Nothing saved yet. Tap Save on a concept to keep it here.'}</p>`}</div>`;
}
function recall(){
  const d=ans?.mode==='recall'?by(ans.id):dueList()[0], any=Object.values(P).filter(x=>x.first&&x.due).map(x=>x.due).sort()[0];
  view.innerHTML=`<div class="dark"><div class="wrap head"><h1>Recall</h1><p>${d?`${dueList().length||'Last'} to answer today.`:any?`All done. The next question comes on ${new Date(any+'T12:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}.`:'Read a concept and answer its question. It comes back here the next day, then after 3, 7, 21 and 60 days.'}</p></div>
  ${d?`<section class="quiz"><div class="wrap"><div class="label"><div>${art(d)}</div></div><div data-quiz="${d.id}" data-mode="recall">${quiz(d,'recall')}</div></div></section>`:`<div class="wrap"><button class="go" data-go="today">Go to today's concept</button></div>`}</div>`;
}
function draw(top=true){
  document.querySelector('nav').hidden=mode==='new'||signedIn===false;
  if(mode==='new'||signedIn===false)return form?login():landing();
  if(!loaded){view.innerHTML=`<div class="wrap head"><h1>${config.appName}</h1><p>Opening today's concept.</p></div>`;return}
  const h=location.hash.slice(1), c=h.startsWith('c-')&&by(h.slice(2)), v=c?'collection':['collection','recall','settings'].includes(h)?h:'today';
  if(c)concept(c,true);else if(v==='collection')collection();else if(v==='recall')recall();else if(v==='settings')settingsView();
  else{const t=todays();t?concept(t):view.innerHTML=`<div class="wrap"><div class="head"><h1>All ${CONCEPTS.length} struck</h1><p>You have read every concept. Recall keeps them fresh.</p><button class="go" data-go="collection">Open the collection</button></div></div>`}
  document.querySelectorAll('nav button').forEach(b=>b.dataset.go===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const n=dueList().length;$('#due').hidden=!n;$('#due').textContent=n;
  const g=v==='recall'?'--i':view.querySelector('article')?'--g':'--paper', el=view.querySelector('article')||document.documentElement;
  bar(g,el);
  if(top)scrollTo(0,0);
}
const go=h=>{ans=null;if(location.hash.slice(1)===h)draw();else location.hash=h};
addEventListener('hashchange',()=>{ans=null;draw()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.go){more=false;go(d.go)}
  else if(d.push)pushClick(d.push,b)
  else if(d.sw){saveSettings({[d.sw]:!cfg()[d.sw]});draw(false);view.querySelector(`[data-sw=${d.sw}]`).focus()}
  else if(d.out)signOut()
  else if(d.start)startLocal()
  else if(d.form){form=d.form==='open';mode='new';signedIn=null;loaded=false;P={};if(form)startAccount().catch(x=>say(x.message));draw();scrollTo(0,0)}
  else if(d.install)install()
  else if(d.share)share(d.share)
  else if(d.wipe)wipe(b)
  else if(d.reset)reset()
  else if(d.open)go('c-'+d.open);
  else if(d.filter){filter=d.filter;const x=$('.chips').scrollLeft;draw(false);$('.chips').scrollLeft=x}
  else if(d.save){put(d.save,{saved:!P[d.save]?.saved});draw(false);view.querySelector('[data-save]').focus()}
  else if(d.next==='more'){more=true;go('today')}
  else if(d.next==='recall'){ans=null;draw()}
  else if(d.ans){
    const q=b.closest('[data-quiz]'), id=q.dataset.quiz, k=+d.ans, mode=q.dataset.mode, o=P[id]||{};
    const box=k===0?(mode==='recall'?Math.min((o.box??-1)+1,4):o.box??0):0;
    if(mode==='recall'||!o.first)put(id,{first:o.first||iso(),box,due:plus(GAP[box])});
    ans={id,k,mode}; if(mode==='read')more=false;
    q.innerHTML=quiz(by(id),mode);
    const w=view.querySelector('.week');if(w)w.outerHTML=week();
    const n=dueList().length;$('#due').hidden=!n;$('#due').textContent=n;
    $('#after').focus({preventScroll:true});$('#after').scrollIntoView({block:'nearest'});
  }
});
// A new day while the app stayed open: refresh when the person comes back.
let day=iso();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&iso()!==day){day=iso();more=false;ans=null;draw()}});

// The phone's status bar takes the colour of the screen.
function bar(name,el){
  const s=document.createElement('i');s.style.color=`var(${name})`;el===document.documentElement?document.body.append(s):el.append(s);
  document.querySelector('meta[name=theme-color]').content=getComputedStyle(s).color;s.remove();
}
const cfg=()=>({daily:true,at:'09:00',evening:false,eveningAt:'20:30',...settings});
function saveSettings(p){settings={...settings,...p};back.set('recon_meta','settings',settings)}

function landing(){
  view.innerHTML=`<div class="login phil"><div class="wrap"><div class="label"><div>${art(by('recurrence'))}</div></div><h1>${config.appName}</h1>
  <p class="lead">One illustrated idea a day, in about three minutes. Then one question, so it stays.</p>
  <button class="go" data-start="1">Start</button>
  <p class="fine-print">No account and no ads. Your progress is saved on this device.${ios&&!isStandalone()?' On iPhone, first tap Share, then Add to Home Screen, and start from there. Safari can erase progress after a week without a visit.':''}</p>
  <button class="link" data-form="open">I have an account</button></div></div>`;
  bar('--r',document.documentElement);
}
function login(){
  view.innerHTML=`<div class="login phil"><div class="wrap"><div class="label"><div>${art(by('recurrence'))}</div></div><h1>Sign in</h1>
  <p class="lead">With your ${config.accountsFrom} account.</p>
  <form id="login"><label class="field">Email<input id="email" type="email" autocomplete="username" required></label>
  <label class="field">Password<input id="pw" type="password" autocomplete="current-password" required></label>
  <button class="go">Sign in</button> <p class="err" id="err" role="alert" hidden></p><p style="margin-top:14px"><button type="button" class="link" data-reset="1">Forgot your password?</button></p><button type="button" class="link" data-form="close">Back</button></form></div></div>`;
  $('#email').value=store.get('recon.email')||store.get('dash.email')||'';
  bar('--r',document.documentElement);
}
const fail=t=>{$('#err').textContent=t;$('#err').hidden=false};
document.addEventListener('submit',async e=>{
  e.preventDefault(); const b=e.target.querySelector('.go'), m=$('#email').value.trim(); $('#err').hidden=true; b.disabled=true; b.textContent='Signing in';
  try{await startAccount(); await back.signIn(m,$('#pw').value); store.set('recon.email',m); store.set('recon.mode','account')}
  catch(x){fail(describeError(x)); b.disabled=false; b.textContent='Sign in'}
});
async function reset(){
  const m=$('#email').value.trim(); if(!m)return fail('Type your email first, then tap the link again.');
  try{await startAccount();await back.resetPassword(m);fail('Check your inbox for a link to choose a new password.')}catch(x){fail(describeError(x))}
}
async function signOut(){try{await disablePush(back)}catch{} store.set('recon.mode','');form=false;await back.signOut()}
async function install(){if(!installer)return;const p=installer;installer=null;p.prompt();await p.userChoice;if(location.hash==='#settings')settingsView()}
async function share(id){
  const c=by(id), url=new URL('./',location.href).href+(c?'#c-'+c.id:''), text=c?c.h:'One illustrated idea a day. Free, no account.';
  if(navigator.share){try{await navigator.share({title:c?c.n:config.appName,text,url});return}catch(x){if(x.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);say('Link copied.')}catch{say(url)}
}
// Two taps, since nothing can bring the progress back.
function wipe(b){
  if(b.dataset.wipe==='1'){b.dataset.wipe='2';b.textContent='Tap again to erase';return}
  wipeLocal();store.set('recon.mode','');location.hash='';location.reload();
}
function installHelp(){
  if(isStandalone())return '';
  const how=installer?'<p>It opens like any other app, and works offline.</p><button class="go" data-install="1">Install</button>'
    :ios?'<p>In Safari, tap Share, then Add to Home Screen.</p>'
    :/instagram|fban|fbav|; wv\)/i.test(navigator.userAgent)?'<p>Open this page in Chrome first, from the menu of this window.</p>'
    :navigator.brave?'<p>Open this page in Chrome and tap Install there. Brave only makes a shortcut.</p>'
    :'<p>Open the browser menu and tap Add to Home screen, then Install.</p>';
  return `<h2>Install</h2>${how}`;
}
const shareRow=()=>`<h2>Share</h2><div class="row"><div>Send the app to a friend<small>The link opens it at once, with nothing to install</small></div><button class="go" data-share="app">Share</button></div>`;

const sw=(k,on,label)=>`<button class="tick" role="switch" aria-checked="${!!on}" aria-label="${label}" data-sw="${k}"></button>`;
async function settingsView(){
  if(mode==='local'){
    view.innerHTML=`<div class="wrap set"><div class="head"><h1>Settings</h1></div>${shareRow()}${installHelp()}
    <h2>Your progress</h2><div class="row"><div>Saved on this device only<small>Clearing the browser data erases it. ${ios&&!isStandalone()?'Safari can also erase it after a week without a visit, unless the app is on the Home Screen. ':''}Daily notifications are not available without an account.</small></div></div>
    <p style="margin-top:14px;display:flex;flex-wrap:wrap;gap:4px 24px"><button class="link" data-wipe="1">Erase my progress</button><button class="link" data-form="open">I have an account</button></p>
    <p style="color:var(--soft);font-size:15px">Version ${VERSION}</p></div>`;
    return;
  }
  const s=cfg(), ok=pushSupported(), on=ok&&await isOn();
  if(location.hash!=='#settings')return;
  view.innerHTML=`<div class="wrap set"><div class="head"><h1>Settings</h1></div>
  <h2>Notifications</h2>
  <div class="row"><div>${!ok?'This browser cannot show notifications':on?'On for this device':'Off for this device'}<small>${ok&&Notification.permission==='denied'?'Blocked by the phone. Allow them for this app in the system settings.':'Each device is turned on separately.'}</small></div>${ok?`<button class="${on?'link':'go'}" data-push="${on?'off':'on'}">${on?'Turn off':'Turn on'}</button>`:''}</div>
  <div class="row"><div>Concept of the day<small>With the number of questions to recall</small></div>${sw('daily',s.daily,'Concept of the day')}</div>
  ${s.daily?`<div class="row"><label for="at">Time</label><input type="time" id="at" value="${s.at}"></div>`:''}
  <div class="row"><div>Evening reminder<small>Only if you have not read that day</small></div>${sw('evening',s.evening,'Evening reminder')}</div>
  ${s.evening?`<div class="row"><label for="eveningAt">Time</label><input type="time" id="eveningAt" value="${s.eveningAt}"></div>`:''}
  ${on?'<p style="margin-top:16px"><button class="go" data-push="test">Send a test</button></p>':''}
  ${shareRow()}${installHelp()}
  <h2>Account</h2><div class="row"><div>${back.email()}<small>Version ${VERSION}</small></div><button class="link" data-out="1">Sign out</button></div></div>`;
}
view.addEventListener('change',e=>{if(e.target.type==='time'&&/^\d\d:\d\d$/.test(e.target.value))saveSettings({[e.target.id]:e.target.value})});
async function pushClick(k,b){
  b.disabled=true;
  try{
    if(k==='on'){const tz=await enablePush(back);saveSettings({...cfg(),tz});say(`Notifications are on. Next one at ${cfg().at}.`)}
    else if(k==='off'){await disablePush(back);say('Notifications are off on this device.')}
    else{await testHere();saveSettings({testAt:Date.now()});say('One came from the phone. A second one should come from the server within 10 minutes.')}
  }catch(x){say(x.message||'That did not work. Try again.')}
  if(location.hash==='#settings')settingsView();else if(k==='on'&&Notification.permission==='granted')b.closest('p').remove();else b.disabled=false;
}

const handlers={
  onUser(u){
    if(!u&&form){signedIn=null;return}   // the sign-in form is open: keep what is typed
    signedIn=!!u;if(u){mode=u.local?'local':'account';form=false}else{mode='new';P={};loaded=false;settings={};state={};ans=null}draw();
  },
  onData(name,docs,fromCache){
    if(name==='recon_meta'){
      const g=id=>{const d=docs.find(x=>x.id===id);if(!d)return{};const{id:_,...r}=d;return r};
      settings=g('settings');state=g('state');if(loaded&&!fromCache)report();return;
    }
    const n=Object.fromEntries(docs.map(({id,...d})=>[id,d])), was=JSON.stringify(P), first=!loaded;
    // An empty offline cache says nothing about the server: wait for it, unless there is no network.
    if(first&&fromCache&&!docs.length&&navigator.onLine)return;
    P=n;loaded=true;
    if(first)draw();else if(JSON.stringify(P)!==was&&!ans&&scrollY<40&&location.hash!=='#settings')draw(false);
    if(!fromCache)report();
  },
  onError:x=>say(describeError(x)),
};
// Without an account, nothing from Firebase is loaded and nothing leaves the device.
function startLocal(){
  store.set('recon.mode','local');
  navigator.storage?.persist?.().catch(()=>{});
  back=createLocal(handlers);back.open();
}
let account=null;
async function startAccount(){
  account??=import('./backend.js').then(m=>{describeError=m.describeError;return back=m.createBackend(config.firebase,handlers)})
    .catch(()=>{account=null;throw new Error('No connection. Check your internet and try again.')});
  back=await account;
}
const known=store.get('recon.mode')??(store.get('recon.email')?'account':'');
if(known==='account'){mode='account';draw();startAccount().catch(x=>say(x.message))}
else if(known==='local'||by(location.hash.slice(3)))startLocal();   // a shared concept opens at once
else draw();

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});
