// Reconnaissance: one illustrated concept a day. Views, quiz and spaced recall.
import { config } from '../config.js';
import { CONCEPTS } from './concepts.js';
import { createLocal, wipeLocal, backupText, restoreLocal } from './local.js';
import { createAccount } from './account.js';
import { pushSupported, isStandalone, enablePush, disablePush, isOn, testHere } from './push.js';
import { VERSION } from './version.js';
import { t, lang, loadLang, LANGS } from './i18n.js';

const $=s=>document.querySelector(s), view=$('#view');
const T={phil:'Philosophy',psy:'Psychology',eco:'Economics',sci:'History of science',art:'Art',life:'Nature',math:'Mathematics',lang:'Language',geo:'Earth and space',bod:'The human body',inv:'Inventions',hist:'History',mus:'Music'}, GAP=[1,3,7,21,60];
const skin=c=>c.t==='art'?'fine':c.t;   // .art is the drawing itself
const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const plus=(n,b=new Date())=>iso(new Date(b.getFullYear(),b.getMonth(),b.getDate()+n));
const by=id=>CONCEPTS.find(c=>c.id===id);
let P={}, filter='all', ans=null, timer, mode='new', form=false, signedIn=null, loaded=false, settings={}, state={}, back=null;   // P: id -> {seen, first, box, due, saved}
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const describeError=x=>x?.message||t('Something went wrong.');
let installer=null;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// Chrome offers its install window once: keep it for our own button.
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e;if(location.hash==='#settings'&&loaded)settingsView()});
addEventListener('appinstalled',()=>{installer=null;say(t('Installed. You will find it with your other apps.'));if(location.hash==='#settings'&&loaded)settingsView()});
const say=t=>{const m=$('#msg');m.textContent=t;m.hidden=false;clearTimeout(timer);timer=setTimeout(()=>m.hidden=true,4500)};
function put(id,ch){
  P[id]={...P[id],...ch}; back.set('recon',id,ch,true); report();
}
// What the notification sender needs to know: the concept of the next opening and the last day read.
let switching=false, autoReports=0, metaKnown=false;
function report(force=false){
  if(!loaded||!metaKnown||switching||(mode==='account'&&state.lang&&state.lang!==lang))return;
  const nx=next(), last=Object.values(P).map(x=>x.first||'').sort().pop()||'';
  const s={title:nx?.n||'',hook:nx?.h||'',last,lang};
  if(force||Object.keys(s).some(k=>s[k]!==state[k])){state=s;back.set('recon_meta','state',s)}
}
// After a sync. Limited, so that two devices on different versions can never answer each other for ever.
const autoReport=()=>{if(autoReports++<20)report()};
async function setLang(l){
  if(l===lang)return;
  try{await loadLang(l)}catch{return say(t('No connection. Check your internet and try again.'))}
  store.set('recon.lang',l);
  if(loaded){state={...state,lang:l};report(true)}
  draw(false);
}
// Another device of this account changed the language: follow it.
async function followLang(){
  if(mode!=='account'||!state.lang||state.lang===lang||switching)return;
  switching=true;
  try{await loadLang(state.lang);store.set('recon.lang',state.lang);if(!ans)draw(false)}catch{}
  switching=false;autoReport();
}
const langPick=()=>`<div class="langs" role="group" aria-label="Language, langue">${Object.entries(LANGS).map(([k,v])=>`<button data-lang="${k}" lang="${k}" aria-pressed="${k===lang}">${v}</button>`).join('')}</div>`;
const read=id=>!!P[id]?.first;
const dueList=()=>CONCEPTS.filter(c=>read(c.id)&&(P[c.id].due||'9')<=iso());
// Every opening brings a concept never shown before. When all have been shown, the unanswered ones
// come round again, the oldest first. An answered one only comes back in Recall.
let cur=null, shown=null, begun=false, since=0;   // the concept of this opening; the one on screen, and whether it is being read
const noted=new Set();
const next=()=>{
  const L=CONCEPTS.filter(c=>!read(c.id)&&c.id!==cur);
  return L.find(c=>!P[c.id]?.seen)||L.sort((a,b)=>P[a.id].seen-P[b.id].seen)[0]||(cur&&!read(cur)?by(cur):undefined);
};
const now=()=>cur&&!read(cur)?by(cur):next();
function todays(){
  if(ans?.mode==='read'&&ans.id===cur)return by(cur);   // its answer is on screen
  const c=now();cur=c?c.id:null;return c;
}
function note(c){
  if(shown!==c.id){shown=c.id;begun=false;since=Date.now()}
  if(!document.hidden&&!read(c.id)&&!noted.has(c.id)){noted.add(c.id);put(c.id,{seen:Date.now()})}
}
const art=c=>`<svg class="art" viewBox="0 0 320 300" aria-hidden="true"><rect class="${c.bg}" width="320" height="300"/>${c.art}</svg>`;
const match=(lit,cls='')=>`<svg class="${cls}" viewBox="0 0 9 32" aria-hidden="true">${lit?`<g class="flame"><path d="M4.5-7Q13 2 9.5 8q-5 5-10 0Q-3 2 4.5-7Z" fill="#ffc72c" stroke="#1a1a3e" stroke-width="1.5"/><path d="M4.5 1q4 4 2 7-2 2-4 0-2-3 2-7Z" fill="#d62f21"/></g>`:'<ellipse cx="4.5" cy="5" rx="4.5" ry="5" fill="#d62f21" stroke="#fff" stroke-width="1.3"/>'}<path d="M2.5 10h4v22h-4z" fill="${lit?'#1a1a3e':'#fff'}" stroke="${lit?'#fff':'#1a1a3e'}" stroke-width="1"/></svg>`;
function week(){
  const n=new Date(), m=(n.getDay()+6)%7, days=new Set(Object.values(P).map(x=>x.first)), names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const k=names.filter((_,i)=>days.has(plus(i-m))).length;
  return `<div class="week" role="img" aria-label="${t('{k} of 7 days read this week',{k})}">${names.map((_,i)=>`<span class="${i===m?'now':''}">${match(days.has(plus(i-m)))}</span>`).join('')}</div>`;
}
const order=c=>{const o=[0,1,2],h=[...c.id].reduce((a,x)=>a+x.charCodeAt(0),0);return [o[h%3],o[(h+1)%3],o[(h+2)%3]]};
function quiz(c,mode){
  const d=ans&&ans.id===c.id&&ans.mode===mode?ans:null;
  return `<h2>${c.q}</h2>${order(c).map(k=>`<button class="opt ${d?(k===0?'good':k===d.k?'bad':''):''}" data-ans="${k}" ${d?'disabled':''}>${c.a[k]}</button>`).join('')}`+
  (d?`<div class="after" id="after" tabindex="-1">${match(d.k===0||mode==='read')}<div><p><b>${t(d.k===0?'Right.':'Not quite.')}</b> ${c.w}</p>${tail(c,mode)}</div></div>`:'');
}
function tail(c,mode){
  const day=P[c.id]?.due, left=dueList().length, nx=now();
  const n=Math.round((new Date(day+'T12:00')-new Date(iso()+'T12:00'))/864e5);
  const again=day>iso()?`<p>${n===1?t('This question comes back tomorrow in Recall.'):t('This question comes back in {n} days in Recall.',{n})}</p>`:'';
  const add=installer&&!isStandalone()?`<p><button class="link" data-install="1">${t('Install the app on this device')}</button></p>`:'';
  const ask=mode==='account'&&pushSupported()&&Notification.permission==='default'?`<p><button class="link" data-push="on">${t('Remind me every day')}</button></p>`:'';
  if(mode==='recall')return again+`<button class="go" data-next="recall">${t(left?'Next question':'Finish')}</button>`;
  return again+ask+add+(nx?`<button class="go" data-next="more">${t('Read another: {n}',{n:nx.n})}</button>`:`<p>${t('That was the last unread concept.')}</p>`);
}
function concept(c,back){
  const s=P[c.id]?.saved;
  view.innerHTML=`<article class="${skin(c)}"><div class="hero"><div class="wrap"><div class="top">${back?`<button data-go="collection">${t('Back to collection')}</button>`:`<b>${config.appName}</b>`}${week()}</div>
  <div class="two"><div class="label"><div>${art(c)}</div></div><div><h1>${c.n}</h1><p class="hook">${c.h}</p>
  <div class="under"><span>${t(T[c.t])}, ${Math.max(2,Math.round((c.body.join(' ')+c.ex+c.no).split(/\s+/).length/130))} min</span><span class="acts"><button data-share="${c.id}"><svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9 14V2M4.5 6 9 1.8 13.5 6M4 10H2v10h14V10h-2" fill="none" stroke="currentColor" stroke-width="2.4"/></svg><span>${t('Share')}</span></button><button data-save="${c.id}" aria-pressed="${!!s}"><svg viewBox="0 0 18 22" aria-hidden="true"><path d="M2 2h14v18l-7-6-7 6Z" fill="${s?'currentColor':'none'}" stroke="currentColor" stroke-width="2.4"/></svg><span>${t(s?'Saved':'Save')}</span></button></span></div></div></div></div></div>
  <div class="read wrap">${c.body.map(p=>`<p>${p}</p>`).join('')}<h2>${t('Use it')}</h2><p>${c.ex}</p><h2>${t('Where it breaks')}</h2><p>${c.no}</p><p><a href="${c.src[1]}" target="_blank" rel="noopener">${t('Go deeper: {s}',{s:c.src[0]})}</a></p></div>
  <section class="quiz"><div class="wrap" data-quiz="${c.id}" data-mode="read">${quiz(c,'read')}</div></section></article>`;
  note(c);
}
function collection(){
  const F={all:'All',unread:'To read',saved:'Saved concepts',...T}, L=CONCEPTS.filter(c=>filter==='all'||(filter==='saved'?P[c.id]?.saved:filter==='unread'?!read(c.id):c.t===filter));
  view.innerHTML=`<div class="wrap"><div class="head"><h1>${t('Collection')}</h1><p>${t('{k} of {n} read. Open any of them, in any order.',{k:CONCEPTS.filter(c=>read(c.id)).length,n:CONCEPTS.length})}</p></div>
  <div class="chips">${Object.entries(F).map(([k,v])=>`<button data-filter="${k}" aria-pressed="${k===filter}">${t(v)}</button>`).join('')}</div>
  ${L.length?`<div class="grid">${L.map(c=>`<button class="${skin(c)}" data-open="${c.id}"><span class="box">${art(c)}</span><span class="cap"><span>${c.n}</span>${match(read(c.id))}</span></button>`).join('')}</div>`:`<p class="none">${t(filter==='unread'?'You have read them all.':'Nothing saved yet. Tap Save on a concept to keep it here.')}</p>`}</div>`;
}
function recall(){
  const d=ans?.mode==='recall'?by(ans.id):dueList()[0], any=Object.values(P).filter(x=>x.first&&x.due).map(x=>x.due).sort()[0];
  view.innerHTML=`<div class="dark"><div class="wrap head"><h1>${t('Recall')}</h1><p>${d?(dueList().length?t('{n} to answer today.',{n:dueList().length}):t('Last to answer today.')):any?t('All done. The next question comes on {d}.',{d:(lang==='fr'?'le ':'')+new Date(any+'T12:00').toLocaleDateString(lang==='fr'?'fr-FR':'en-GB',{weekday:lang==='fr'?undefined:'long',day:'numeric',month:'long'})}):t('Read a concept and answer its question. It comes back here the next day, then after 3, 7, 21 and 60 days.')}</p></div>
  ${d?`<section class="quiz"><div class="wrap"><div class="label"><div>${art(d)}</div></div><div data-quiz="${d.id}" data-mode="recall">${quiz(d,'recall')}</div></div></section>`:`<div class="wrap"><button class="go" data-go="today">${t("Go to today's concept")}</button></div>`}</div>`;
}
function draw(top=true){
  document.querySelector('nav').hidden=mode==='new'||signedIn===false;
  if(mode==='new'||signedIn===false)return form?login():landing();
  if(!loaded){view.innerHTML=`<div class="wrap head"><h1>${config.appName}</h1><p>${t("Opening today's concept.")}</p></div>`;return}
  const h=location.hash.slice(1), c=h.startsWith('c-')&&by(h.slice(2)), v=c?'collection':['collection','recall','settings'].includes(h)?h:'today';
  if(c)concept(c,true);else if(v==='collection')collection();else if(v==='recall')recall();else if(v==='settings')settingsView();
  else{const c=todays();c?concept(c):view.innerHTML=`<div class="wrap"><div class="head"><h1>${t('All {n} struck',{n:CONCEPTS.length})}</h1><p>${t('You have read every concept. Recall keeps them fresh.')}</p><button class="go" data-go="collection">${t('Open the collection')}</button></div></div>`}
  document.querySelectorAll('nav button').forEach(b=>{b.firstChild.nodeValue=t({today:'Today',collection:'Collection',recall:'Recall',settings:'Settings'}[b.dataset.go]);b.dataset.go===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  const n=dueList().length;$('#due').hidden=!n;$('#due').textContent=n;
  const g=v==='recall'?'--i':view.querySelector('article')?'--g':'--paper', el=view.querySelector('article')||document.documentElement;
  bar(g,el);
  if(top)scrollTo(0,0);
}
const go=h=>{ans=null;history.scrollRestoration='auto';if(location.hash.slice(1)===h)draw();else location.hash=h};   // going back finds its place again
addEventListener('hashchange',()=>{ans=null;draw()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.go)go(d.go)
  else if(d.push)pushClick(d.push,b)
  else if(d.sw){saveSettings({[d.sw]:!cfg()[d.sw]});draw(false);view.querySelector(`[data-sw=${d.sw}]`).focus()}
  else if(d.out)signOut()
  else if(d.start)startLocal()
  else if(d.lang)setLang(d.lang)
  else if(d.form==='close'&&store.get('recon.mode')==='local'){form=false;history.replaceState(null,'','#settings');startLocal()}   // back where the link is
  else if(d.form){form=d.form==='open';if(form)history.replaceState(null,'','#today');mode='new';signedIn=null;loaded=false;P={};if(form)account().connect().catch(x=>say(describeError(x)));draw();scrollTo(0,0)}
  else if(d.install)install()
  else if(d.share){begun=true;share(d.share)}
  else if(d.wipe)wipe(b)
  else if(d.backup)backup()
  else if(d.restore)pickBackup()
  else if(d.reset)reset()
  else if(d.open)go('c-'+d.open);
  else if(d.filter){filter=d.filter;const x=$('.chips').scrollLeft;draw(false);$('.chips').scrollLeft=x}
  else if(d.save){begun=true;put(d.save,{saved:!P[d.save]?.saved});draw(false);view.querySelector('[data-save]').focus()}
  else if(d.next==='more')go('today')
  else if(d.next==='recall'){ans=null;draw()}
  else if(d.ans){
    const q=b.closest('[data-quiz]'), id=q.dataset.quiz, k=+d.ans, mode=q.dataset.mode, o=P[id]||{};
    const box=k===0?(mode==='recall'?Math.min((o.box??-1)+1,4):o.box??0):0;
    if(mode==='recall'||!o.first)put(id,{first:o.first||iso(),box,due:plus(GAP[box])});
    ans={id,k,mode};
    q.innerHTML=quiz(by(id),mode);
    const w=view.querySelector('.week');if(w)w.outerHTML=week();
    const n=dueList().length;$('#due').hidden=!n;$('#due').textContent=n;
    $('#after').focus({preventScroll:true});$('#after').scrollIntoView({block:'nearest'});
  }
});
// Coming back to the app counts as opening it. Only what was left in the middle a moment ago stays:
// a concept being read and not answered yet, or the other pages.
const soon=l=>Date.now()-l.at<10*60e3, reading=l=>!!l&&l.begun&&!l.done&&soon(l), onToday=()=>['','#today'].includes(location.hash);
let left=null, day=iso();   // how the app was left: what was on screen, and when
function reopen(){cur=null;shown=null;ans=null;noted.clear();if(!onToday())history.replaceState(null,'','#today');draw()}
document.addEventListener('visibilitychange',()=>{
  if(!loaded)return;
  if(document.hidden){
    const id=view.querySelector('[data-mode=read]')?.dataset.quiz;
    begun||=scrollY>150||Date.now()-since>20e3;   // scrolled, or looked at for a while
    left={id,begun:!!id&&begun,done:!!ans,y:Math.round(scrollY),hash:location.hash,at:Date.now()};
    store.set('recon.left',JSON.stringify(left));return;
  }
  const l=left, stay=!l||(l.id?reading(l):soon(l)&&!(l.done&&!dueList().length));
  if(!stay)reopen();
  else if(l?.done){ans=null;draw()}   // Recall: on to the next question
  else if(!l||iso()!==day)draw(false);   // opened in the background until now, or a new day
  day=iso();
});

// The phone's status bar takes the colour of the screen.
function bar(name,el){
  const s=document.createElement('i');s.style.color=`var(${name})`;el===document.documentElement?document.body.append(s):el.append(s);
  document.querySelector('meta[name=theme-color]').content=getComputedStyle(s).color;s.remove();
}
const cfg=()=>({daily:true,at:'09:00',evening:false,eveningAt:'20:30',...settings});
function saveSettings(p){settings={...settings,...p};back.set('recon_meta','settings',settings)}

// The account is for the few who have one: a small line in Settings, and here only where one was used before.
const knowsAccount=()=>!!store.get('recon.email');
function landing(){
  view.innerHTML=`<div class="login phil"><div class="wrap">${langPick()}<div class="label"><div>${art(by('recurrence'))}</div></div><h1>${config.appName}</h1>
  <p class="lead">${t('One illustrated idea a day, in about three minutes. Then one question, so it stays.')}</p>
  <button class="go" data-start="1">${t('Start')}</button>
  <p class="fine-print">${t('No account and no ads. Your progress is saved on this device.')}${ios&&!isStandalone()?' '+t('On iPhone, first tap Share, then Add to Home Screen, and start from there. Safari can erase progress after a week without a visit.'):''}</p>
  <p style="display:flex;flex-wrap:wrap;gap:4px 24px;margin:0"><button class="link" data-restore="1">${t('Restore a backup')}</button>${knowsAccount()?`<button class="link" data-form="open">${t('I have an account')}</button>`:''}</p></div></div>`;
  bar('--r',document.documentElement);
}
function login(){
  view.innerHTML=`<div class="login phil"><div class="wrap"><div class="label"><div>${art(by('recurrence'))}</div></div><h1>${t('Sign in')}</h1>
  <p class="lead">${t('With your {a} account.',{a:config.accountsFrom})}</p>
  <form id="login"><label class="field">${t('Email')}<input id="email" type="email" autocomplete="username" required></label>
  <label class="field">${t('Password')}<input id="pw" type="password" autocomplete="current-password" required></label>
  <button class="go">${t('Sign in')}</button> <p class="err" id="err" role="alert" hidden></p><p style="margin-top:14px"><button type="button" class="link" data-reset="1">${t('Forgot your password?')}</button></p><button type="button" class="link" data-form="close">${t('Back')}</button></form></div></div>`;
  $('#email').value=store.get('recon.email')||store.get('dash.email')||'';
  bar('--r',document.documentElement);
}
const fail=t=>{$('#err').textContent=t;$('#err').hidden=false};
document.addEventListener('submit',async e=>{
  e.preventDefault(); const b=e.target.querySelector('.go'), m=$('#email').value.trim(); $('#err').hidden=true; b.disabled=true; b.textContent=t('Signing in');
  try{await account().signIn(m,$('#pw').value); store.set('recon.email',m); store.set('recon.mode','account')}
  catch(x){fail(describeError(x)); b.disabled=false; b.textContent=t('Sign in')}
});
async function reset(){
  const m=$('#email').value.trim(); if(!m)return fail(t('Type your email first, then tap the link again.'));
  try{await account().resetPassword(m);fail(t('Check your inbox for a link to choose a new password.'))}catch(x){fail(describeError(x))}
}
async function signOut(){
  try{await disablePush(back)}catch{}
  form=false;try{await back.signOut();store.set('recon.mode','')}catch(x){say(describeError(x))}
}
async function install(){if(!installer)return;const p=installer;installer=null;p.prompt();await p.userChoice;if(location.hash==='#settings')settingsView()}
async function share(id){
  const c=by(id), url=new URL('./',location.href).href+(c?'#c-'+c.id:''), text=c?c.h:t('One illustrated idea a day. Free, no account.');
  if(navigator.share){try{await navigator.share({title:c?c.n:config.appName,text,url});return}catch(x){if(x.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);say(t('Link copied.'))}catch{say(url)}
}
// On a phone the share window offers Files, Drive, WhatsApp or email. Elsewhere the file is downloaded.
async function backup(){
  const f=new File([backupText(P,iso())],`Reconnaissance backup ${iso()}.txt`,{type:'text/plain'});
  if(matchMedia('(pointer: coarse)').matches&&navigator.canShare?.({files:[f]})){
    try{await navigator.share({files:[f]})}catch(x){if(x.name==='AbortError')return;download(f)}
  }else download(f);
  store.set('recon.backup',iso());say(t('Backup made. Keep the file somewhere other than this device.'));
  if(location.hash==='#settings'&&mode==='local')settingsView();
}
function download(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60e3)}
const picker=Object.assign(document.createElement('input'),{type:'file',accept:'.txt,text/plain'});
function pickBackup(){picker.value='';picker.click()}
picker.addEventListener('change',async()=>{
  const f=picker.files[0];if(!f)return;
  try{
    const n=restoreLocal(await f.text(),CONCEPTS.map(c=>c.id));
    ans=null;cur=null;shown=null;noted.clear();loaded=false;startLocal();
    say(t(n===1?'1 concept restored.':'{n} concepts restored.',{n}));
  }catch(x){say(describeError(x))}
});
// Two taps, since only a backup can bring the progress back.
function wipe(b){
  if(b.dataset.wipe==='1'){b.dataset.wipe='2';b.textContent=t('Tap again to erase');return}
  wipeLocal();store.set('recon.mode','');store.set('recon.left','');store.set('recon.backup','');location.hash='';location.reload();
}
function installHelp(){
  if(isStandalone())return '';
  const how=installer?`<p>${t('It opens like any other app, and works offline.')}</p><button class="go" data-install="1">${t('Install')}</button>`
    :ios?`<p>${t('In Safari, tap Share, then Add to Home Screen.')}</p>`
    :/instagram|fban|fbav|; wv\)/i.test(navigator.userAgent)?`<p>${t('Open this page in Chrome first, from the menu of this window.')}</p>`
    :navigator.brave?`<p>${t('Open this page in Chrome and tap Install there. Brave only makes a shortcut.')}</p>`
    :`<p>${t('Open the browser menu and tap Add to Home screen, then Install.')}</p>`;
  return `<h2>${t('Install')}</h2>${how}`;
}
const langRow=()=>`<h2>${lang==='fr'?'Langue':'Language'}</h2>${langPick()}`;
const shareRow=()=>`<h2>${t('Share')}</h2><div class="row"><div>${t('Send the app to a friend')}<small>${t('The link opens it at once, with nothing to install')}</small></div><button class="go" data-share="app">${t('Share')}</button></div>`;

const sw=(k,on,label)=>`<button class="tick" role="switch" aria-checked="${!!on}" aria-label="${label}" data-sw="${k}"></button>`;
async function settingsView(){
  if(mode==='local'){
    view.innerHTML=`<div class="wrap set"><div class="head"><h1>${t('Settings')}</h1></div>${langRow()}${shareRow()}${installHelp()}
    <h2>${t('Your progress')}</h2><div class="row"><div>${t('Saved on this device only')}<small>${t('Clearing the browser data erases it.')} ${ios&&!isStandalone()?t('Safari can also erase it after a week without a visit, unless the app is on the Home Screen.')+' ':''}${t('Daily notifications are not available without an account.')}</small></div></div>
    <div class="row"><div>${t('Save a backup')}<small>${t('A small file to keep in your email or cloud, for when you change phone.')} ${store.get('recon.backup')?t('Last one: {d}.',{d:new Date(store.get('recon.backup')+'T12:00').toLocaleDateString(lang==='fr'?'fr-FR':'en-GB',{day:'numeric',month:'long'})}):t('None yet.')}</small></div><button class="go" data-backup="1">${t('Save file')}</button></div>
    <div class="row"><div>${t('Restore a backup')}<small>${t('It adds to what is already here.')}</small></div><button class="link" data-restore="1">${t('Choose file')}</button></div>
    <p style="margin-top:14px;display:flex;flex-wrap:wrap;gap:4px 24px"><button class="link" data-wipe="1">${t('Erase my progress')}</button></p>
    <p class="foot"><span>${t('Version {v}',{v:VERSION})}</span><button data-form="open">${t('I have an account')}</button></p></div>`;
    return;
  }
  const s=cfg(), ok=pushSupported(), on=ok&&await isOn();
  if(location.hash!=='#settings')return;
  view.innerHTML=`<div class="wrap set"><div class="head"><h1>${t('Settings')}</h1></div>
  ${langRow()}
  <h2>${t('Notifications')}</h2>
  <div class="row"><div>${t(!ok?'This browser cannot show notifications':on?'On for this device':'Off for this device')}<small>${t(ok&&Notification.permission==='denied'?'Blocked by the phone. Allow them for this app in the system settings.':'Each device is turned on separately.')}</small></div>${ok?`<button class="${on?'link':'go'}" data-push="${on?'off':'on'}">${t(on?'Turn off':'Turn on')}</button>`:''}</div>
  <div class="row"><div>${t('Concept of the day')}<small>${t('With the number of questions to recall')}</small></div>${sw('daily',s.daily,t('Concept of the day'))}</div>
  ${s.daily?`<div class="row"><label for="at">${t('Time')}</label><input type="time" id="at" value="${s.at}"></div>`:''}
  <div class="row"><div>${t('Evening reminder')}<small>${t('Only if you have not read that day')}</small></div>${sw('evening',s.evening,t('Evening reminder'))}</div>
  ${s.evening?`<div class="row"><label for="eveningAt">${t('Time')}</label><input type="time" id="eveningAt" value="${s.eveningAt}"></div>`:''}
  ${on?`<p style="margin-top:16px"><button class="go" data-push="test">${t('Send a test')}</button></p>`:''}
  ${shareRow()}${installHelp()}
  <h2>${t('Account')}</h2><div class="row"><div>${back.email()}<small>${t('Version {v}',{v:VERSION})}</small></div><button class="link" data-out="1">${t('Sign out')}</button></div></div>`;
}
view.addEventListener('change',e=>{if(e.target.type==='time'&&/^\d\d:\d\d$/.test(e.target.value))saveSettings({[e.target.id]:e.target.value})});
async function pushClick(k,b){
  b.disabled=true;
  try{
    if(k==='on'){const tz=await enablePush(back);saveSettings({...cfg(),tz});say(t('Notifications are on. Next one at {t}.',{t:cfg().at}))}
    else if(k==='off'){await disablePush(back);say(t('Notifications are off on this device.'))}
    else{await testHere();saveSettings({testAt:Date.now()});say(t('One came from the phone. A second one should come from the server within 10 minutes.'))}
  }catch(x){say(x.message||t('That did not work. Try again.'))}
  if(location.hash==='#settings')settingsView();else if(k==='on'&&Notification.permission==='granted')b.closest('p').remove();else b.disabled=false;
}

// What the screen depends on, to redraw only when another device changed it.
const sum=()=>JSON.stringify(CONCEPTS.map(({id})=>{const p=P[id]||{};return [p.first,p.box,p.due,p.saved]}));
const handlers={
  onUser(u){
    if(!u&&form){signedIn=null;return}   // the sign-in form is open: keep what is typed
    if(u&&loaded&&mode==='account')return;   // opened from the copy on this device: already on screen
    signedIn=!!u;if(u){mode=u.local?'local':'account';form=false}else{mode='new';P={};loaded=false;settings={};state={};metaKnown=false;ans=null;cur=null;noted.clear()}draw();
  },
  onData(name,docs,fromCache){
    if(name==='recon_meta'){
      const g=id=>{const d=docs.find(x=>x.id===id);if(!d)return{};const{id:_,...r}=d;return r};
      settings=g('settings');state=g('state');metaKnown=true;followLang();if(loaded&&!fromCache)autoReport();return;
    }
    const was=sum(), first=!loaded;
    P=Object.fromEntries(docs.map(({id,...d})=>[id,d]));loaded=true;
    if(first){draw();if(resume&&shown===resume.id)scrollTo(0,resume.y);resume=null}
    else if(sum()!==was&&!ans&&scrollY<40&&location.hash!=='#settings')draw(false);
    if(!fromCache)autoReport();
  },
  onError:x=>say(describeError(x)),
};
// Without an account, nothing from Firebase is loaded and nothing leaves the device.
function startLocal(){
  store.set('recon.mode','local');
  navigator.storage?.persist?.().catch(()=>{});
  back=createLocal(handlers);back.open();
}
let theAccount=null;
// Its answers can come late, after the person went back to using the app without an account: then they are ignored.
const ofAccount=Object.fromEntries(Object.entries(handlers).map(([k,f])=>[k,(...a)=>{if(back===theAccount)f(...a)}]));
const account=()=>back=theAccount??=createAccount(config.firebase,ofAccount);
const known=store.get('recon.mode')??(store.get('recon.email')?'account':'');
// First visit: the language of the phone. People who already use the app stay in English until they choose.
const first=store.get('recon.lang')??(!known&&/^fr/i.test(navigator.language||'')?'fr':'en');
try{await loadLang(first);store.set('recon.lang',first)}catch{/* English */}
// A concept left half-read a moment ago is still there. Otherwise the phone may reopen the app on the
// concept where it was left: that is an opening like any other.
let resume=null, last=null;
try{last=JSON.parse(store.get('recon.left'))}catch{}
history.scrollRestoration='manual';   // a reload must not scroll a new concept to where the last one was
if(reading(last)&&(onToday()||location.hash===last.hash)){resume=last;cur=last.id}
else if(isStandalone()&&last?.id&&location.hash===last.hash)history.replaceState(null,'','#today');
if(known==='account'){mode='account';draw();account().open().catch(x=>say(describeError(x)))}
else if(known==='local'||by(location.hash.slice(3)))startLocal();   // a shared concept opens at once
else draw();

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});
