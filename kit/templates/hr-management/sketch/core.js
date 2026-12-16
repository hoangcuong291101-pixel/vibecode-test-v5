const ICONS = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  kanban: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  checks: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', left: '<path d="m15 18-6-6 6-6"/>',
  collapse: '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-1.04 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98 1.04 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  list: '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
};
const ic = (n, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
Object.assign(ICONS, {
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>'
});
const KEY = 'hr-management-sketch-v1';
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { /* Mở dữ liệu mẫu. */ }
if (state?.version !== 1) state = seed();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const db = () => state.companies[state.active];
const me = () => state.accounts.find(u=>u.id===state.user);
const operator = company => company?.operatorId || Object.keys(company?.members||{}).find(id=>company.members[id]==='owner');
const recruiter = () => !!state.user&&operator(db())===state.user;
const match = (rows,id) => rows.find(row=>row.id===id);
const userName = id => match(state.accounts,id)?.name || 'Trang tuyển dụng';
const job = id => match(db().jobs,id);
const person = id => match(db().candidates,id);
const application = id => match(db().applications,id);
const userJobs = () => recruiter()?db().jobs:[];
const visibleApps = () => recruiter()?db().applications:[];
const visibleInterviews = () => recruiter()?db().interviews:[];
const newId = () => crypto.randomUUID();
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize = v => String(v??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
const contains = (v,q) => normalize(v).includes(normalize(q));
const date = v => v ? v.split('-').reverse().join('/') : 'Chưa đặt';
const offset = (day,step) => new Date(Date.parse(day)+step*86400000).toISOString().slice(0,10);
const minutes = time => Number(time.slice(0,2))*60+Number(time.slice(3));
const endTime = ({time,duration}) => { const end = minutes(time)+Number(duration); return String(Math.floor(end/60)%24).padStart(2,'0')+':'+String(end%60).padStart(2,'0'); };
const money = n => Number(n).toLocaleString('vi-VN')+' ₫';
const description = (title,text) => '<section><h3>'+esc(title)+'</h3><p class="pre">'+esc(text||'Chưa cập nhật')+'</p></section>';
const parseRoute = () => {
  const [path,q] = (location.hash.slice(1)||'/').split('?');
  return {parts:path.split('/').filter(Boolean), q:new URLSearchParams(q)};
};
const url = hash => location.href.split('#')[0]+hash;
const navigate = hash => { if (location.hash===hash) render(); else location.hash=hash; };
const ACT = {}, FORM = {}, CHANGE = {};
const ui = {sketch:false, drawer:false, display:'normal', pop:'', week:DEMO_DAY, taskDay:'', mod:null};
const chip = (label,tint='gray') => '<span class="chip tint-'+tint+'">'+esc(label)+'</span>';
const avatar = (name,tint='blue') => '<span class="avatar tint-'+tint+'" aria-hidden="true">'+esc((name||'?').split(' ').slice(-2).map(word=>word[0]).join(''))+'</span>';
const btn = (text,action,id='',style='',icon='') => '<button type="button" class="button '+style+'" data-action="'+action+'" data-id="'+esc(id)+'">'+(icon?ic(icon):'')+esc(text)+'</button>';
const iconBtn = (label,action,id,icon) => '<button type="button" class="button icon-button" data-action="'+action+'" data-id="'+esc(id)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+ic(icon)+'</button>';
const link = (text,href,style='',icon='') => '<a class="button '+style+'" href="'+esc(href)+'">'+(icon?ic(icon):'')+esc(text)+'</a>';
const pageTitle = (title,sub='',actions='') => '<header class="page-head"><div><h1>'+esc(title)+'</h1>'+(sub?'<p class="muted">'+esc(sub)+'</p>':'')+'</div><div class="actions">'+actions+'</div></header>';
const empty = (msg,actions='') => '<div class="empty">'+ic('search')+'<p>'+esc(msg)+'</p>'+actions+'</div>';
const select = (name,options,value='',attrs='') => '<select name="'+name+'" '+attrs+'>'+options.map(o=>{
  const [key,label] = Array.isArray(o)?o:[o,o];
  return '<option value="'+esc(key)+'" '+(String(key)===String(value)?'selected':'')+'>'+esc(label)+'</option>';
}).join('')+'</select>';
const input = (name,val='',attrs='') => '<input name="'+name+'" value="'+esc(val)+'" '+attrs+'>';
const area = (name,val='',attrs='') => '<textarea name="'+name+'" '+attrs+'>'+esc(val)+'</textarea>';
const check = (name,value,label,on=false) => '<label class="check"><input type="checkbox" name="'+name+'" value="'+esc(value)+'" '+(on?'checked':'')+'> '+esc(label)+'</label>';
const field = (label,control) => '<label class="field"><span>'+esc(label)+'</span>'+control+'</label>';
const form = (action,body,submit,id='') => '<form data-form="'+action+'" data-id="'+esc(id)+'">'+body+'<p class="form-error" role="alert" hidden></p>'+(submit?'<button class="button primary" type="submit">'+esc(submit)+'</button>':'')+'</form>';
const formError = (el,msg,name) => { const out=$('.form-error',el); out.textContent=msg; out.hidden=false; if(name) el.elements[name]?.focus(); };
const tabStrip = (options,active) => '<nav class="tabs" aria-label="Các mục">'+options.map(([key,label,href])=>'<a href="'+esc(href)+'" '+(key===active?'aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+'</nav>';
const nameRow = (name,sub='',tint='blue') => '<span class="name-row">'+avatar(name,tint)+'<span><strong>'+esc(name)+'</strong><small>'+esc(sub)+'</small></span></span>';
const dept = id => match(db().departments,id);
const deptChip = id => {const d=dept(id);return chip(d?.name||'Chưa chọn phòng ban',d?.color);};
const deptOptions = () => db().departments.map(d=>[d.id,d.name]);
const pageRows = (rows,page,per=8) => rows.slice((page-1)*per,page*per);
function pager(total,q,path,per=8) {
  const count=Math.ceil(total/per);
  if(count<=1) return '';
  const page=Number(q.get('page'))||1;
  const href = n => {const next=new URLSearchParams(q);next.set('page',n);return path+'?'+next;};
  return '<nav class="pager" aria-label="Chia trang">'+Array.from({length:count},(_,i)=>'<a class="button '+(i+1===page?'primary':'')+'" href="'+esc(href(i+1))+'">'+(i+1)+'</a>').join('')+'</nav>';
}
function sheet(title,content) {
  ui.mod = {title,content};
  $('#overlay').innerHTML = '<div class="scrim" data-action="close"></div><aside class="sheet" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><header><h2>'+esc(title)+'</h2>'+iconBtn('Đóng','close','','x')+'</header><div class="sheet-body">'+content+'</div></aside>';
  $('.sheet button').focus();
}
function closeSheet() { ui.mod=null; $('#overlay').replaceChildren(); }
function confirmBox(title,body,label,accept) {
  ui.accept=accept;
  sheet(title,'<p>'+esc(body)+'</p><div class="actions">'+btn('Huỷ','close')+btn(label,'confirm','','danger')+'</div>');
}
ACT.confirm = () => {const accept=ui.accept;closeSheet();accept?.();};
ACT.close=closeSheet;
function toast(msg,action) {
  const el=document.createElement('div');
  el.className='toast';
  el.innerHTML='<span>'+esc(msg)+'</span>'+(action?'<button type="button">'+esc(action.label)+'</button>':'');
  if(action) $('button',el).onclick=()=>{el.remove();action.run();};
  $('#toasts').append(el);
  setTimeout(()=>el.remove(),action?5000:3200);
}
function update(msg) { save(); closeSheet(); render(); if(msg) toast(msg); }
function log(app,text) {
  db().activity.unshift({id:newId(),candidate:app.candidate,application:app.id,user:state.user,text,date:DEMO_DAY,at:Date.now()});
}
function copyText(text) {
  const box=document.createElement('textarea');
  box.className='clipboard';
  box.value=text;
  document.body.append(box);box.select();
  const copied=document.execCommand('copy');
  box.remove();
  return copied;
}
function csv(name,rows) {
  const value = v => {
    const text=String(v??'');
    return '"'+(/^[=+\-@\t\r]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
  };
  download(new Blob(['\ufeff'+rows.map(row=>row.map(value).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name);
}
function download(blob,name) {
  const href=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=href;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function fileField(label,images=false,required=false) {
  return '<label class="drop-target">'+ic('download')+'<strong>'+esc(label)+'</strong><small>Kéo tệp vào đây hoặc bấm để chọn. PDF, DOC, DOCX'+(images?', JPG, PNG':'')+', tối đa 5 MB.</small><input type="file" name="file" accept=".pdf,.doc,.docx'+(images?',.jpg,.jpeg,.png':'')+'" '+(required?'required':'')+'></label>';
}
function fileError(file,images=false) {
  if (!file?.name) return '';
  if (!/\.(pdf|docx?)$/i.test(file.name) && !(images && /\.(jpe?g|png)$/i.test(file.name))) return images?'Chỉ nhận PDF, DOC, DOCX, JPG hoặc PNG.':'Chỉ nhận tệp PDF, DOC hoặc DOCX.';
  return file.size>5*1024*1024?'Tệp tối đa 5 MB.':'';
}
function fileStore(key,blob) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('hr-sketch-files',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const database=request.result;
      const transaction=database.transaction('files',blob?'readwrite':'readonly');
      const store=transaction.objectStore('files');
      const operation=blob?store.put(blob,key):store.get(key);
      transaction.oncomplete=()=>{database.close();resolve(operation.result);};
      transaction.onabort=()=>{database.close();reject(transaction.error);};
    };
  });
}
function samplePDF() {
  const stream='BT /F1 23 Tf 54 760 Td (HO SO UNG TUYEN) Tj 0 -42 Td /F1 12 Tf (Hoa Sen - Ho so mau) Tj ET';
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let pdf='%PDF-1.4\n';
  const offsets=objects.map((object,i)=>{const start=pdf.length;pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n';return start;});
  const xref=pdf.length;
  pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return new Blob([pdf],{type:'application/pdf'});
}
async function addFile(file,title) {
  const id=newId();
  await fileStore(id,file);
  return {id,name:file.name,title:title||file.name,date:DEMO_DAY,user:state.user};
}
function fileBlob(record) {
  if(!record.sample)return fileStore(record.id);
  if(/\.pdf$/i.test(record.name))return Promise.resolve(samplePDF());
  const example=String.raw`{\rtf1\ansi\fs28 Curriculum Vitae\par\fs22 Ho so mau Hoa Sen\par Kinh nghiem: tu van khach hang, theo doi don hang va phoi hop van hanh.}`;
  return Promise.resolve(new Blob([example],{type:'application/rtf'}));
}
function filesList(owner,type) {
  return owner.files.map(f=>'<div class="line"><div class="grow"><strong>'+esc(f.title)+'</strong><small>'+esc(f.name)+' | '+date(f.date)+'</small></div>'+
    iconBtn('Tải '+f.name,'file-download',type+'/'+owner.id+'/'+f.id,'download')+
    (recruiter()?iconBtn('Xoá '+f.name,'file-delete',type+'/'+owner.id+'/'+f.id,'trash'):'')+'</div>').join('');
}
function fileAccess(id) {
  const [type,recordId,fileId]=id.split('/');
  const allowed=type==='candidate'&&visibleApps().some(a=>a.candidate===recordId);
  const owner=allowed?(type==='candidate'?person(recordId):match(db().people,recordId)):null;
  return {type,owner,record:owner&&match(owner.files,fileId)};
}
ACT['file-download'] = async el => {
  const {record}=fileAccess(el.dataset.id);
  if(!record)return;
  const blob=await fileBlob(record);
  if(blob)download(blob,record.name);else toast('Bản mẫu chỉ có tên tệp này.');
};
ACT['file-delete'] = el => {
  const {owner,record}=fileAccess(el.dataset.id);
  if(!record||!recruiter())return;
  confirmBox('Xoá tệp '+record.name+'?','Tệp sẽ được gỡ khỏi hồ sơ.','Xoá tệp',()=>{
    owner.files=owner.files.filter(f=>f.id!==record.id);
    if(owner.primary===record.id)owner.primary=owner.files.at(-1)?.id||'';
    update('Đã xoá tệp.');
  });
};
let previewUrl;
async function loadPreview() {
  const frame=$('[data-preview]');
  if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
  if(!frame)return;
  const {record}=fileAccess(frame.dataset.preview);
  const blob=record&&await fileBlob(record);
  if(blob&&frame.isConnected){previewUrl=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));frame.src=previewUrl;}
}
