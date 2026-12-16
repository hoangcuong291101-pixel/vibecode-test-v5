const notFound = item => pageTitle('Không tìm thấy '+item)+empty('Kiểm tra liên kết hoặc chọn một mục trong menu.',link('Về tổng quan','#/','primary'));
const noAccess = () => pageTitle('Bạn không có quyền xem trang này')+empty('Kiểm tra vai trò hoặc chọn một mục khác.',link('Về tổng quan','#/'));
const BRAND = 'Tuyển dụng';
const INIT_PATHS = ['sign-in','sign-up','start'];
const NAV = [['','Tổng quan','dashboard'],['jobs','Tin tuyển dụng','briefcase'],['pipeline','Theo dõi ứng viên','kanban'],
  ['interviews','Lịch phỏng vấn','calendar'],['notifications','Thông báo','bell'],['settings','Cài đặt','settings']];
const BRAND_BENEFITS=['Đăng tin và nhận CV qua trang tuyển dụng riêng','Theo dõi hồ sơ và lịch phỏng vấn','Soạn email cho ứng viên từ mẫu'];
const brand = () => '<span class="brand-mark">'+ic('users')+'</span><strong>'+BRAND+'</strong>';
function authFrame(title,body,aside='') {
  return '<main class="auth"><section class="brand-panel"><a class="brand" href="#/">'+brand()+'</a>'+
    '<div><h1>Tuyển đúng người, giữ hồ sơ gọn một chỗ</h1><ul>'+BRAND_BENEFITS.map(item=>'<li>'+ic('check')+esc(item)+'</li>').join('')+'</ul></div>'+
    '</section><section class="auth-content">'+aside+'<div class="auth-box"><h2>'+esc(title)+'</h2>'+body+'</div></section></main>';
}
function authScreen(name) {
  if(name==='start'){
    if(!me())return authFrame('Bắt đầu',link('Đăng nhập','#/sign-in','primary'));
    if(recruiter())return authFrame('Đã có trang tuyển dụng',link('Về tổng quan','#/','primary'));
    return authFrame('Tạo trang tuyển dụng',form('company-create',field('Tên doanh nghiệp',input('name','','required')),'Tạo trang'));
  }
  const signup=name==='sign-up';
  const main=form(signup?'sign-up':'sign-in',(signup?field('Họ và tên',input('name','','required autocomplete="name"')):'')+
    field('Tên đăng nhập',input('username','','required autocomplete="username"'))+
    field('Mật khẩu',input('password','','type="password" required '+(signup?'minlength="6" autocomplete="new-password"':'autocomplete="current-password"')))+
    (signup?field('Nhập lại mật khẩu',input('confirm','','type="password" required autocomplete="new-password"')):''),
    signup?'Đăng ký':'Đăng nhập');
  return authFrame(signup?'Đăng ký':'Đăng nhập',main+(!signup?'<p class="sample-login">Tài khoản mẫu: <b>demo</b>. Mật khẩu <b>demo123</b>.</p>':''),
    '<div class="auth-switch">'+(signup?'Đã có tài khoản? ':'Chưa có tài khoản? ')+'<a href="#/'+(signup?'sign-in':'sign-up')+'">'+(signup?'Đăng nhập':'Đăng ký')+'</a></div>');
}
function enterAccount(account) {
  state.user=account.id;
  state.active=Object.keys(state.companies).find(key=>operator(state.companies[key])===account.id)||'';
  save();
  navigate(state.active?'#/':'#/start');
}
FORM['sign-in']=(el,fd)=>{
  const account=state.accounts.find(u=>u.username===normalize(fd.get('username').trim())&&u.password===fd.get('password'));
  if(!account)return formError(el,'Tên đăng nhập hoặc mật khẩu chưa đúng.','password');
  enterAccount(account);
};
FORM['sign-up']=(el,fd)=>{
  const name=fd.get('name').trim(),username=normalize(fd.get('username').trim()),password=fd.get('password');
  if(!name)return formError(el,'Vui lòng nhập họ tên.','name');
  if(!/^[a-z0-9_.-]{3,32}$/.test(username))return formError(el,'Tên đăng nhập cần 3–32 ký tự thường, số hoặc dấu gạch.','username');
  if(state.accounts.some(u=>u.username===username))return formError(el,'Tên đăng nhập đã được sử dụng.','username');
  if(password!==fd.get('confirm'))return formError(el,'Mật khẩu nhập lại chưa khớp.','confirm');
  const account={id:newId(),name,username,password};
  state.accounts.push(account);enterAccount(account);
};
FORM['company-create']=(el,fd)=>{
  if(!me()||recruiter())return;
  const name=fd.get('name').trim();
  if(!name)return formError(el,'Vui lòng nhập tên doanh nghiệp.','name');
  const base=normalize(name).replace(/^(cong ty( tnhh| co phan)?|cua hang)\s+/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'doanh-nghiep';
  let slug=base,i=2;
  while(state.companies[slug])slug=base+'-'+i++;
  state.companies[slug]=blankCompany(name,slug,state.user);state.active=slug;
  save();navigate('#/');toast('Đã tạo doanh nghiệp.');
};
ACT.logout=()=>{state.user='';save();navigate('#/sign-in');};
ACT.mode=()=>{state.mode=state.mode==='light'?'dark':'light';save();render();};
ACT.drawer=()=>{ui.drawer=!ui.drawer;render();};
ACT['copy-link']=el=>toast(copyText(url(el.dataset.id))?'Đã sao chép.':'Không sao chép được liên kết.');
ACT['copy-value']=el=>toast(copyText(el.dataset.id)?'Đã sao chép.':'Không sao chép được mã.');
ACT['account-menu']=()=>{
  sheet('Tài khoản','<p>'+esc(me().name)+'</p><div class="stack">'+
    btn(state.mode==='light'?'Giao diện tối':'Giao diện sáng','mode')+btn('Đăng xuất','logout','','','logout')+'</div>');
};
function shell(path,body) {
  const current=path==='candidates'?'pipeline':path;
  const fresh=recentActivity().filter(item=>item.at>(db().seenAt||0)).length;
  const nav=NAV.map(([key,label,icon])=>'<a class="nav-link" href="#/'+key+'" '+(current===key?'aria-current="page"':'')+'>'+ic(icon)+
    '<span>'+esc(label)+'</span>'+(key==='notifications'&&fresh?'<span class="notification-count">'+fresh+'</span>':'')+'</a>').join('');
  return '<div class="layout'+(ui.drawer?' drawer-open':'')+'"><aside class="sidebar"><div class="brand">'+brand()+'</div>'+
    '<span class="company-name">'+esc(db().name)+'</span><nav class="sidebar-links" aria-label="Menu chính">'+nav+'</nav>'+
    '<div class="sidebar-bottom"><a class="nav-link" href="#/settings/email-templates">'+ic('mail')+'Mẫu email</a>'+
    '<button type="button" class="nav-link account" data-action="account-menu">'+avatar(me().name,'purple')+'<span class="grow">'+esc(me().name)+'</span>'+ic('down')+'</button></div></aside>'+
    '<div class="drawer-backdrop" data-action="drawer"></div><div class="workspace"><header class="topbar">'+
    '<span class="mobile-menu">'+iconBtn('Mở menu','drawer','','menu')+'</span><div class="search-box">'+
    '<label class="global-search"><input id="global-search" placeholder="Tìm ứng viên hoặc tin tuyển dụng" autocomplete="off" aria-label="Tìm nhanh">'+ic('search')+'</label>'+
    '<div class="search-results" id="search-results" hidden></div></div></header><main class="content">'+body+'</main></div></div>';
}
function recentActivity() {
  const ids=new Set(visibleApps().map(a=>a.id));
  return db().activity.filter(x=>ids.has(x.application)).sort((a,b)=>b.at-a.at).slice(0,20);
}
function notificationScreen() {
  const list=recentActivity();
  return pageTitle('Thông báo','',list.some(item=>item.at>(db().seenAt||0))?btn('Đánh dấu đã đọc','activity-read'):'')+
    '<section class="panel">'+(list.length?list.map(x=>'<a class="line record notification-row" href="'+appLink(application(x.application))+'">'+
    '<span class="grow"><strong>'+esc(person(x.candidate)?.name)+'</strong><small>'+esc(x.text)+'</small></span>'+
    (x.at>(db().seenAt||0)?chip('Mới','blue'):'')+'<small>'+date(x.date)+'</small></a>').join(''):empty('Chưa có thông báo.'))+'</section>';
}
ACT['activity-read']=()=>{if(recruiter()){db().seenAt=Date.now();save();render();}};
function searchResults(value) {
  const el=$('#search-results');
  const q=value.trim();
  el.hidden=q.length<2;
  if(el.hidden)return;
  const candidates=[...new Map(visibleApps().map(a=>[a.candidate,a])).values()].filter(a=>{const c=person(a.candidate);return contains(c.name+' '+c.email,q);});
  const jobs=userJobs().filter(j=>contains(j.title,q));
  const group=(title,rows)=>rows.length?'<section><strong>'+title+'</strong>'+rows.slice(0,5).map(([href,label])=>'<a href="'+href+'">'+esc(label)+'</a>').join('')+'</section>':'';
  el.innerHTML=group('Ứng viên',candidates.map(a=>[appLink(a),person(a.candidate).name]))+
    group('Tin tuyển dụng',jobs.map(j=>['#/jobs/'+j.id,j.title]))||'<p>Không tìm thấy kết quả.</p>';
}

function dashboard() {
  const jobs=userJobs().filter(activeOffers), apps=visibleApps(), interviews=visibleInterviews().filter(i=>!i.cancelled&&i.date>=DEMO_DAY)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const counts=[['Tin đang tuyển',jobs.length,'#/jobs?status=open'],['Hồ sơ cần sàng lọc',apps.filter(a=>a.stage===0&&!a.rejected).length,'#/pipeline?view=list&stage=0'],
    ['Phỏng vấn sắp tới',interviews.length,'#/interviews']];
  return pageTitle('Tổng quan','',link('Tạo tin tuyển dụng','#/jobs/new','primary','plus'))+
    '<div class="metrics">'+counts.map(([label,value,href])=>'<a class="panel metric" href="'+href+'"><span>'+label+'</span><b>'+value+'</b></a>').join('')+'</div>'+
    '<div class="home-grid"><section class="panel"><h2>Phỏng vấn sắp tới</h2>'+
    (interviews.length?interviews.slice(0,5).map(interviewRow).join(''):empty('Chưa có lịch phỏng vấn.'))+
    '<div class="toolbar">'+link('Mở lịch','#/interviews')+btn('Lên lịch phỏng vấn','interview-new','','','calendar')+'</div></section>'+
    '<section class="panel"><h2>Hồ sơ mới</h2>'+candidateRows(apps.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4))+
    '<div class="toolbar">'+link('Mở danh sách','#/pipeline?view=list')+'</div></section></div>';
}

function careersScreen(slug,id,q) {
  const d=Object.hasOwn(state.companies,slug)?state.companies[slug]:null;
  const preview=q.get('preview')==='1'&&d===db()&&recruiter(), path=d?careerPath(d):'';
  if(!d||(!d.enabled&&!preview))return '<main class="public">'+pageTitle('Trang tuyển dụng hiện không khả dụng')+'</main>';
  const href=(j)=>careerPath(d,j)+(preview?'?preview=1':'');
  const wrap=body=>'<main class="public">'+(preview?'<div class="career-preview-bar"><span>Bản xem trước</span>'+link('Về cài đặt','#/jobs/careers')+'</div>':'')+
    '<header class="career-hero">'+(d.cover?'<img class="career-cover" data-career-image="'+esc(d.cover.id)+'" alt="" hidden>':'')+
    '<a class="career-brand" href="'+href()+'">'+(d.logo?'<img class="career-logo" data-career-image="'+esc(d.logo.id)+'" alt="" hidden>':'<span class="brand-mark">'+ic('building')+'</span>')+
    '<span>'+esc(d.name)+'</span></a><h1>'+esc(id?'Cơ hội nghề nghiệp':'Vị trí đang tuyển')+'</h1></header>'+body+
    (d.email?'<footer>Liên hệ tuyển dụng <a href="mailto:'+esc(d.email)+'">'+esc(d.email)+'</a></footer>':'')+'</main>';
  if(!id){
    const jobs=d.jobs.filter(activeOffers);
    return wrap((d.intro?'<section class="career-about"><h2>Về '+esc(d.name)+'</h2><p class="pre">'+esc(d.intro)+'</p></section>':'')+
      '<section class="career-list"><h2>Vị trí đang mở</h2>'+(jobs.length?jobs.map(j=>{
        const dep=match(d.departments,j.department);
        return '<a class="panel career-opening" href="'+href(j)+'"><span class="career-icon">'+ic('briefcase')+'</span><span class="grow"><strong>'+
          esc(j.title)+'</strong><small>'+esc([j.location,j.employment,dep?.name].filter(Boolean).join(' · '))+'</small></span>'+
          (j.deadline?'<small>Hạn '+date(j.deadline)+'</small>':'')+ic('right')+'</a>';
      }).join(''):empty('Hiện chưa có vị trí đang tuyển.'))+'</section>');
  }
  const j=match(d.jobs,id);
  if(!j||(!preview&&!activeOffers(j)))return wrap(pageTitle('Vị trí hiện không nhận hồ sơ','',link('Tất cả vị trí',href())));
  if(!preview&&ui.submitted===slug+'/'+id)return wrap(pageTitle('Đã nhận hồ sơ của bạn','Chúng tôi sẽ liên hệ qua email nếu hồ sơ phù hợp.',link('Xem vị trí khác',path,'primary')));
  return wrap(pageTitle(j.title,[j.location,j.employment,j.visible?jobPay(j,true):'',j.deadline?'Hạn '+date(j.deadline):''].filter(Boolean).join(' · '),link('Tất cả vị trí',href()))+
    '<div class="split career-application"><section class="panel">'+description('Mô tả công việc',j.description)+
    (j.requirements?description('Yêu cầu',j.requirements):'')+(j.benefits?description('Quyền lợi',j.benefits):'')+'</section>'+
    '<section class="panel"><h2>Nộp hồ sơ ứng tuyển</h2>'+form(preview?'preview-apply':'apply',field('Họ và tên',input('name','','required maxlength="80"'))+
      field('Email',input('email','','required type="email"'))+field('Số điện thoại',input('phone','','required type="tel"'))+
      field('Bạn biết tin qua đâu',select('source',SOURCES,SOURCES[0]))+fileField('Tải CV',false,true)+
      field('Lời nhắn',area('cover','','maxlength="2000"'))+
      '<span hidden>'+field('Trang cá nhân',input('website','','autocomplete="off" tabindex="-1"'))+'</span>'+
      check('consent','1','Tôi đồng ý để '+d.name+' xử lý hồ sơ tuyển dụng.'),preview?'':'Gửi hồ sơ',slug+'/'+id)+'</section></div>');
}
FORM['preview-apply']=()=>toast('Đang xem trước trang tuyển dụng.');
FORM.apply=async(el,fd,button)=>{
  const [slug,id]=el.dataset.id.split('/'),d=state.companies[slug],j=d&&match(d.jobs,id);
  if(!d?.enabled||!j||!activeOffers(j))return formError(el,'Vị trí này đã ngừng nhận hồ sơ.');
  const v=Object.fromEntries(fd),error=fileError(v.file);
  if(error)return formError(el,error,'file');
  if(!v.consent)return formError(el,'Bạn cần đồng ý để chúng tôi xử lý hồ sơ.','consent');
  if(!v.name.trim()||!v.phone.trim())return formError(el,'Vui lòng nhập họ tên và số điện thoại.');
  const now=Date.now(), recent=d.submissions.filter(at=>now-at<600000);
  if(recent.length>=5)return formError(el,'Bạn gửi quá nhiều lần. Vui lòng thử lại sau ít phút.');
  if(v.website){ui.submitted=el.dataset.id;render();return;}
  const email=v.email.trim().toLowerCase(), known=d.candidates.find(c=>c.email.toLowerCase()===email);
  if(known&&d.applications.some(a=>a.candidate===known.id&&a.job===id))return formError(el,'Bạn đã nộp hồ sơ cho vị trí này.');
  button.textContent='Đang gửi…';
  const file=await addFile(v.file);
  const c=known||{id:newId(),name:v.name.trim(),email,phone:v.phone,source:v.source,location:'',headline:'',sourceNote:'',labels:[],files:[]};
  c.files.push(file);c.primary=file.id;if(!c.phone)c.phone=v.phone;
  if(!known)d.candidates.push(c);
  const a=addApplication(d,c,j,v.cover,true);
  d.activity.unshift({id:newId(),candidate:c.id,application:a.id,user:'',text:'Nộp hồ sơ vào '+j.title+' qua trang tuyển dụng (nguồn: '+v.source+').',date:DEMO_DAY,at:now});
  d.submissions=[...recent,now];save();ui.submitted=el.dataset.id;render();
};

function sketchToolbar() {
  const tools=[['normal','Có dữ liệu'],['loading','Đang tải'],['empty','Rỗng'],['error','Lỗi']];
  $('#sketch').innerHTML=(ui.sketch?'<aside class="sketch-panel"><strong>Công cụ sketch</strong><small>Chỉ có trong bản phác</small><div class="actions">'+
    btn('Mở dữ liệu mẫu','sketch-demo')+
    '</div><div class="actions">'+btn('Sáng','sketch-mode','light',state.mode==='light'?'primary':'')+btn('Tối','sketch-mode','dark',state.mode==='dark'?'primary':'')+'</div>'+
    '<div class="actions">'+tools.map(([k,l])=>btn(l,'sketch-state',k,ui.display===k?'primary':'')).join('')+'</div>'+
    btn('Đặt lại dữ liệu mẫu','sketch-reset')+'</aside>':'')+btn('Công cụ sketch','sketch-toggle','',ui.sketch?'':'sketch-toggle','settings');
}
ACT['sketch-toggle']=()=>{ui.sketch=!ui.sketch;sketchToolbar();};
ACT['sketch-demo']=()=>{state.user='u1';state.active=Object.keys(state.companies).find(key=>operator(state.companies[key])==='u1')||'';ui.display='normal';save();closeSheet();navigate(state.active?'#/':'#/start');};
ACT['sketch-mode']=el=>{state.mode=el.dataset.id;save();render();};
ACT['sketch-state']=el=>{ui.display=el.dataset.id;render();};
ACT['sketch-reset']=()=>confirmBox('Đặt lại dữ liệu mẫu?','Các chỉnh sửa trong bản phác sẽ được thay bằng dữ liệu mẫu.','Đặt lại',()=>{
  const mode=state.mode;state=seed();state.mode=mode;ui.display='normal';ui.submitted='';save();navigate('#/');toast('Đã đặt lại dữ liệu mẫu.');
});
function protectedScreen(parts,q) {
  const [name,id,action]=parts;
  switch(name){
    case undefined:return dashboard();
    case 'jobs':return id==='careers'?careersSettings(q):id==='new'?jobEditor():action==='edit'?jobEditor(id):id?jobDetail(id,q):jobsScreen(q);
    case 'pipeline':return pipelineScreen(q,id,q.get('view')!=='list');
    case 'candidates':return id?candidateDetail(id,q):pipelineScreen(q,'',false);
    case 'interviews':return interviewScreen(q);
    case 'notifications':return notificationScreen();
    case 'settings':return settingsScreen(id);
    default:return notFound('trang');
  }
}
function render() {
  document.documentElement.dataset.mode=state.mode;
  const {parts,q}=parseRoute(),[name,id,third]=parts;
  let html;
  if(name==='careers')html=careersScreen(id,third,q);
  else if(INIT_PATHS.includes(name))html=authScreen(name);
  else if(!me()){navigate('#/sign-in');return;}
  else if(!recruiter()){navigate('#/start');return;}
  else {
    const content=ui.display==='loading'?pageTitle('Đang tải dữ liệu')+'<div class="skeleton" role="status" aria-label="Đang tải"></div>':
      ui.display==='empty'?pageTitle('Chưa có dữ liệu')+empty('Dữ liệu của màn này sẽ hiện ở đây.') :
      ui.display==='error'?pageTitle('Không tải được dữ liệu')+empty('Vui lòng thử lại.',btn('Thử lại','sketch-state','normal','primary')):protectedScreen(parts,q);
    html=shell(name||'',content);
  }
  $('#app').innerHTML=html;sketchToolbar();$('#sketch').hidden=name==='careers';loadCareerImages();loadPreview().catch(()=>toast('Không mở được bản xem trước.'));
}
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-action]');
  if(control){
    const action=ACT[control.dataset.action];
    if(action)Promise.resolve().then(()=>action(control,event)).catch(error=>{console.error(error);toast('Không thực hiện được thao tác.');});
  }
  if(!event.target.closest('.search-box')&&$('#search-results'))$('#search-results').hidden=true;
});
document.addEventListener('submit',async event=>{
  const el=event.target,handler=FORM[el.dataset.form];
  if(!handler)return;
  event.preventDefault();
  if(el.dataset.busy)return;
  const submitter=event.submitter;
  el.dataset.busy='1';if(submitter)submitter.disabled=true;
  try{await handler(el,new FormData(el),submitter);}
  catch(error){console.error(error);if($('.form-error',el))formError(el,'Không lưu được dữ liệu hoặc tệp trong trình duyệt.');else toast('Không lưu được dữ liệu.');}
  finally{delete el.dataset.busy;if(submitter)submitter.disabled=false;}
});
document.addEventListener('invalid',event=>{
  const el=event.target, owner=el.form;
  if(!owner||!$('.form-error',owner))return;
  event.preventDefault();
  const failed=[...owner.elements].find(control=>control.willValidate&&!control.validity.valid);
  if(el!==failed)return;
  const label=el.closest('.field')?.firstElementChild?.textContent||'trường bắt buộc';
  const message=el.validity.typeMismatch&&el.type==='email'?'Email không hợp lệ.':
    el.type==='radio'?'Vui lòng chấm đủ các tiêu chí.':
    el.type==='file'?'Vui lòng chọn tệp.':
    el.validity.valueMissing?'Vui lòng nhập '+label.toLowerCase()+'.':'Kiểm tra giá trị ở mục '+label.toLowerCase()+'.';
  formError(owner,message,el.type==='radio'?undefined:el.name);
},true);
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.dataset.change)CHANGE[el.dataset.change]?.(el);
  if(el.form?.dataset.form==='interview-save')interviewConflict(el.form);
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='global-search')searchResults(el.value);

});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    if(ui.mod)closeSheet();else if($('#search-results'))$('#search-results').hidden=true;
  }
  if(event.key==='Enter'&&event.target.id==='global-search'){
    const first=$('#search-results:not([hidden]) a');
    if(first){event.preventDefault();first.click();}
  }
});
document.addEventListener('dragstart',event=>{
  const card=event.target.closest('[data-card][draggable="true"]');
  if(card){event.dataTransfer.setData('text/plain',card.dataset.card);event.dataTransfer.effectAllowed='move';}
});
document.addEventListener('dragover',event=>{
  if(event.target.closest('.drop-target,[data-stage]'))event.preventDefault();
});
document.addEventListener('drop',event=>{
  const target=event.target.closest('.drop-target,[data-stage]');
  if(!target)return;
  event.preventDefault();
  if(target.matches('.drop-target')&&event.dataTransfer.files.length){
    $('input',target).files=event.dataTransfer.files;return;
  }
  if(target.dataset.stage!==undefined)moveStage(application(event.dataTransfer.getData('text/plain')),Number(target.dataset.stage),event.target.closest('[data-card]')?.dataset.card);
});
window.addEventListener('hashchange',()=>{ui.display='normal';ui.drawer=false;ui.submitted='';closeSheet();window.scrollTo(0,0);render();});
window.addEventListener('storage',event=>{
  if(event.key!==KEY||!event.newValue)return;
  const next=JSON.parse(event.newValue);
  state={...next,user:state.user,active:state.active,mode:state.mode};
  if(!ui.mod)render();
});
if(!location.hash)location.hash='#/';
render();
