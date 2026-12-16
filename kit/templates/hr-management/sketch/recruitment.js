const statusChip = j => chip(JOB_STATUS[j.status],{draft:'gray',open:'green',paused:'yellow',closed:'gray'}[j.status]);
const appLink = (a,tab='') => '#/candidates/'+a.candidate+'?app='+a.id+(tab?'&tab='+tab:'');
const criteriaFields = values => Array.from({length:5},(_,i)=>field('Tiêu chí '+(i+1),input('criteria'+i,values[i]||'',i<3?'required maxlength="60"':'maxlength="60"')));
const getCriteria = f => Array.from({length:5},(_,i)=>String(f.get('criteria'+i)||'').trim()).filter(Boolean);
const jobPay = (j,publicView=false) => (!publicView || j.visible)&&(j.min||j.max)
  ? [j.min,j.max].filter(Boolean).map(money).join(' – ') : 'Thoả thuận';
const activeOffers = j => j.status==='open'&&(!j.deadline||j.deadline>=DEMO_DAY);
const availableJobs = () => db().jobs.filter(j=>j.status==='open'||j.status==='paused');
const hiringCount = id => db().applications.filter(a=>a.job===id&&a.stage===4&&!a.rejected).length;
const queryForm = (path,body) => '<form class="toolbar" data-form="query" data-id="'+esc(path)+'">'+body+'<button class="button" type="submit">'+ic('filter')+'Lọc</button></form>';
FORM.query=(el,fd)=>{
  const q=new URLSearchParams([...fd].filter(([,v])=>v));
  navigate(el.dataset.id+(q.size?'?'+q:''));
};
function jobsScreen(q) {
  const jobs=userJobs(), status=q.get('status')||'', search=q.get('q')||'', dep=q.get('dep')||'';
  const rows=jobs.filter(j=>(!status||j.status===status)&&(!dep||j.department===dep)&&contains(j.title,search));
  const page=Number(q.get('page'))||1;
  return pageTitle('Tin tuyển dụng',jobs.length+' tin',link('Tạo tin tuyển dụng','#/jobs/new','primary','plus'))+recruitmentTabs('jobs')+
    tabStrip([['','Tất cả', '#/jobs'],...Object.entries(JOB_STATUS).map(([key,label])=>[key,label+' '+jobs.filter(j=>j.status===key).length,'#/jobs?status='+key])],status)+
    queryForm('#/jobs',input('status',status,'type="hidden"')+input('q',search,'aria-label="Tìm tin" placeholder="Tìm tin tuyển dụng"')+select('dep',[['','Mọi phòng ban'],...deptOptions()],dep,'aria-label="Phòng ban"'))+
    '<div class="lines">'+pageRows(rows,page).map(j=>{
      const candidates=db().applications.filter(a=>a.job===j.id&&!a.rejected&&a.stage<4).length;
      return '<a class="line record" href="#/jobs/'+j.id+'"><span class="grow"><strong>'+esc(j.title)+'</strong><small>'+esc(j.location+', '+j.employment)+'</small></span>'+
      '<span class="line-stat"><b>Đã nhận '+hiringCount(j.id)+'/'+j.count+'</b><small>'+candidates+' ứng viên đang xét</small></span><span class="line-stat '+(j.deadline&&j.deadline<DEMO_DAY?'negative':'')+'">Hạn '+date(j.deadline)+'</span>'+statusChip(j)+deptChip(j.department)+'</a>';
    }).join('')+(rows.length?'':empty('Chưa có tin tuyển dụng phù hợp.',recruiter()?link('Tạo tin tuyển dụng','#/jobs/new','primary') : ''))+'</div>'+pager(rows.length,q,'#/jobs');
}
function jobEditor(id) {
  if(!recruiter())return noAccess();
  const j=id?job(id):{title:'',status:'draft',location:'',employment:EMPLOYMENT[0],count:1,owner:state.user,criteria:db().criteria,team:[]};
  if(!j)return notFound('tin tuyển dụng');
  const fields=field('Vị trí',input('title',j.title,'required maxlength="100"'))+field('Phòng ban',select('department',deptOptions(),j.department,'required'))+
    field('Địa điểm làm việc',input('location',j.location,'required'))+field('Hình thức',select('employment',EMPLOYMENT,j.employment))+
    field('Số lượng cần tuyển',input('count',j.count,'type="number" required min="1" max="99"'))+
    '<div class="two">'+field('Lương từ',input('min',j.min,'type="number" min="0"'))+field('Lương đến',input('max',j.max,'type="number" min="0"'))+'</div>'+
    check('visible','1','Hiện mức lương trên trang tuyển dụng',j.visible)+field('Hạn nộp hồ sơ',input('deadline',j.deadline,'type="date"'))+
    field('Mô tả công việc',area('description',j.description,'required maxlength="5000"'))+field('Yêu cầu',area('requirements',j.requirements,'maxlength="5000"'))+
    field('Quyền lợi',area('benefits',j.benefits,'maxlength="5000"'))+
    '<div class="actions">'+(id?'<button class="button primary" name="intent" value="save">Lưu thay đổi</button>':'<button class="button" name="intent" value="draft">Lưu nháp</button><button class="button primary" name="intent" value="publish">Đăng tin</button>')+'</div>';
  return pageTitle(id?'Sửa tin tuyển dụng':'Tạo tin tuyển dụng','',link('Về danh sách','#/jobs'))+
    '<section class="panel editor-panel">'+form('job-save',fields,'',id||'')+'</section>';
}
FORM['job-save']=(el,fd,submitter)=>{
  if(!recruiter())return;
  const d=Object.fromEntries(fd), previous=job(el.dataset.id);
  const status=submitter?.value==='publish'?'open':previous?.status||'draft';
  if(!d.title.trim())return formError(el,'Vui lòng nhập tên vị trí.','title');
  if(d.max&&Number(d.max)<Number(d.min))return formError(el,'Lương đến phải lớn hơn hoặc bằng lương từ.','max');
  if(status==='open'&&d.deadline&&d.deadline<DEMO_DAY)return formError(el,'Hạn nộp phải từ hôm nay trở đi.','deadline');
  const payload={...d,title:d.title.trim(),status,count:Number(d.count),min:Number(d.min),max:Number(d.max),visible:fd.has('visible'),criteria:previous?.criteria||[...db().criteria],team:previous?.team||[],owner:state.user};
  const saved=previous?Object.assign(previous,payload):{id:newId(),...payload};
  if(!previous)db().jobs.unshift(saved);
  save();navigate('#/jobs/'+saved.id);
  toast(status==='draft'?'Đã lưu nháp.':previous?'Đã lưu thay đổi.':'Đã đăng tin. Tin đã hiện trên trang tuyển dụng.');
};
function jobDetail(id,q) {
  const j=userJobs().find(x=>x.id===id);
  if(!j)return notFound('tin tuyển dụng');
  const tab=q.get('tab')==='candidates'?'candidates':'about', rows=visibleApps().filter(a=>a.job===id);
  const next={draft:['open','Đăng tin'],open:['paused','Tạm dừng'],paused:['open','Tiếp tục tuyển'],closed:['open','Mở lại']}[j.status];
  const actions=link('Sửa tin','#/jobs/'+id+'/edit','','pencil')+btn(next[1],'job-state',id+'/'+next[0],'primary')+
    (['open','paused'].includes(j.status)?btn('Đóng tin','job-state',id+'/closed'):'');
  return pageTitle(j.title,[j.location,j.employment,jobPay(j)].join(' · '),actions)+
    '<div class="toolbar">'+statusChip(j)+deptChip(j.department)+link('Xem trước tin',careerPath(db(),j)+'?preview=1')+
    (!rows.length?btn('Xoá tin','job-delete',id,'danger'):'')+'</div>'+
    (hiringCount(id)>=j.count&&j.status==='open'?'<p class="notice">Đã nhận đủ '+hiringCount(id)+'/'+j.count+' người.</p>':'')+
    tabStrip([['about','Thông tin'],['candidates','Ứng viên ('+rows.length+')']].map(([k,l])=>[k,l,'#/jobs/'+id+'?tab='+k]),tab)+
    '<section class="panel">'+(tab==='candidates'?candidateRows(rows):
      '<div class="toolbar">'+shareActions(db(),j)+'</div><div class="stack">'+description('Mô tả công việc',j.description)+
      (j.requirements?description('Yêu cầu',j.requirements):'')+(j.benefits?description('Quyền lợi',j.benefits):'')+'</div>')+'</section>';
}
ACT['job-state']=el=>{
  if(!recruiter())return;
  const [id,status]=el.dataset.id.split('/'),j=job(id);
  if(!j)return;
  if(status==='open'&&j.deadline&&j.deadline<DEMO_DAY)return toast('Hạn nộp phải từ hôm nay trở đi. Hãy sửa tin trước khi mở lại.');
  const commit=()=>{j.status=status;update(status==='open'?'Đã đăng tin. Tin đã hiện trên trang tuyển dụng.':status==='closed'?'Đã đóng tin.':'Đã tạm dừng tin.');};
  if(status==='closed')confirmBox('Đóng tin '+j.title+'?','Trang tuyển dụng sẽ ngừng nhận hồ sơ. Các ứng viên đang xét giữ nguyên.','Đóng tin',commit);
  else commit();
};
ACT['job-delete']=el=>{
  const j=job(el.dataset.id);
  if(!recruiter()||!j||db().applications.some(a=>a.job===j.id))return;
  confirmBox('Xoá tin '+j.title+'?','Tin sẽ được gỡ khỏi danh sách.','Xoá tin',()=>{
    db().jobs=db().jobs.filter(item=>item!==j);save();navigate('#/jobs');toast('Đã xoá tin.');
  });
};
function filteredApps(q,jobId,board) {
  const selected=jobId||q.get('job'), text=q.get('q')||'', stateFilter=q.get('status')||(board?'active':'all');
  return visibleApps().filter(a=>{
    const j=job(a.job),c=person(a.candidate);
    return j&&c&&(!selected||j.id===selected)&&(!board||selected||j.status==='open')&&
      (!q.get('source')||c.source===q.get('source'))&&(!q.get('label')||c.labels.includes(q.get('label')))&&
      (!q.get('stage')||String(a.stage)===q.get('stage'))&&contains(c.name+' '+c.email,text)&&
      (stateFilter==='all'||(stateFilter==='rejected'?!!a.rejected:!a.rejected&&(stateFilter==='hired'?a.stage===4:board||a.stage!==4)));
  });
}
function candidateRows(rows) {
  return rows.length?'<div class="lines">'+rows.map(a=>{
    const c=person(a.candidate),j=job(a.job),scores=appScores(a);
    const avg=scores.length?(scores.reduce((s,x)=>s+average(x.ratings),0)/scores.length).toLocaleString('vi-VN',{maximumFractionDigits:1}):'';
    return '<a class="line record" href="'+appLink(a)+'">'+nameRow(c.name,c.email)+'<span class="grow">'+esc(j.title)+'<small>'+esc(c.source)+' | '+date(a.date)+(avg?' | Điểm TB '+avg:'')+'</small></span>'+
      chip(a.rejected?'Đã loại':db().stages[a.stage],a.rejected?'red':'blue')+'<span class="line-stat">'+candidateLabels(c)+'</span></a>';
  }).join('')+'</div>':empty('Không tìm thấy ứng viên theo bộ lọc.');
}
const candidateLabels = c => c.labels.map(id=>match(db().labels,id)).filter(Boolean).map(l=>chip(l.name,l.color)).join('');
function card(a) {
  const c=person(a.candidate), j=job(a.job), canDrag=recruiter()&&!a.rejected;
  return '<article class="candidate-card" data-card="'+a.id+'" draggable="'+canDrag+'"><div class="card-title"><a href="'+appLink(a)+'">'+esc(c.name)+'</a>'+
    (recruiter()?iconBtn('Thao tác với '+c.name,'candidate-menu',a.id,'more'):'<span title="Chỉ Tuyển dụng hoặc Quản trị được chuyển vòng">'+ic('lock')+'</span>')+
    '</div><a class="candidate-email" href="'+appLink(a)+'">'+esc(c.email||'Chưa có email')+'</a><div class="card-tags">'+
    '<span class="chip tint-red">'+ic('pin')+esc(c.location||j.location)+'</span><span class="chip tint-yellow">'+ic('briefcase')+esc(j.title)+'</span>'+deptChip(j.department)+'</div>'+
    '<small>Nộp '+date(a.date).slice(0,5)+(a.fresh?' '+chip('Mới','blue'):'')+(a.rejected?' '+chip('Đã loại','red'):'')+'</small></article>';
}
function pipelineScreen(q,jobId,board) {
  const root='#/pipeline', rows=filteredApps(q,jobId,board), selected=jobId||q.get('job')||'';
  const page=Math.max(1,Number(q.get('page'))||1);
  const query=new URLSearchParams(q);if(selected)query.set('job',selected);
  query.delete('page');
  function viewHref(view){const p=new URLSearchParams(query);p.set('view',view);return root+'?'+p;}
  const controls=queryForm(root,input('view',board?'board':'list','type="hidden"')+
    input('q',q.get('q'),'placeholder="Tìm ứng viên" aria-label="Tìm ứng viên"')+
    select('job',[['','Tất cả tin'],...userJobs().map(j=>[j.id,j.title])],selected,'aria-label="Tin tuyển dụng"')+
    select('stage',[['','Mọi vòng'],...db().stages.map((stage,i)=>[i,stage])],q.get('stage'),'aria-label="Vòng"')+
    select('status',[['','Mặc định'],['all','Tất cả trạng thái'],['active','Đang xét'],['rejected','Đã loại'],['hired','Đã nhận']],q.get('status'),'aria-label="Trạng thái"'));
  const tabs=tabStrip([['board','Bảng',viewHref('board')],['list','Danh sách',viewHref('list')]],board?'board':'list');
  return pageTitle('Theo dõi ứng viên','',(!board?btn('Xuất CSV','candidate-csv','','','download'):'')+btn('Thêm ứng viên','candidate-add',selected,'primary','plus'))+
    tabs+controls+(board?'<div class="board">'+db().stages.map((stage,i)=>{
      const col=rows.filter(a=>a.stage===i);
      return '<section class="board-column" data-stage="'+i+'"><div class="column-head"><h2>'+esc(stage)+'</h2><span class="board-count">'+col.length+'</span></div>'+
        (col.length?col.map(card).join(''):'<p class="muted column-empty">Chưa có hồ sơ</p>')+'</section>';
    }).join('')+'</div>':'<section class="panel">'+candidateRows(pageRows(rows,page))+pager(rows.length,new URLSearchParams(viewHref('list').split('?')[1]+'&page='+page),root)+'</section>');
}
ACT['candidate-csv']=()=>{
  if(!recruiter())return;
  const rows=filteredApps(parseRoute().q,'',false).map(a=>{
    const c=person(a.candidate),scores=appScores(a);
    return [c.name,c.email,c.phone,job(a.job).title,db().stages[a.stage],a.rejected?'Đã loại':a.stage===4?'Đã nhận':'Đang xét',c.source,
      c.labels.map(id=>match(db().labels,id)?.name).filter(Boolean).join(', '),date(a.date),scores.length?(scores.reduce((sum,s)=>sum+average(s.ratings),0)/scores.length).toFixed(1):''];
  });
  csv('ung-vien-'+DEMO_DAY+'.csv',[['Họ tên','Email','SĐT','Tin','Vòng','Trạng thái','Nguồn','Nhãn','Ngày nộp','Điểm TB'],...rows]);
};
function candidateFields(c,editing=false) {
  return field('Họ và tên',input('name',c.name,'required maxlength="80"'))+field('Email',input('email',c.email,'type="email" '+(editing?'':'required')))+
    field('Số điện thoại',input('phone',c.phone,'type="tel"'))+field('Địa điểm',input('location',c.location))+
    field('Vị trí hiện tại',input('headline',c.headline))+field('Nguồn',select('source',SOURCES,c.source))+
    field('Ghi chú nguồn',input('sourceNote',c.sourceNote))+'<fieldset><legend>Nhãn</legend>'+db().labels.map(l=>check('labels',l.id,l.name,c.labels?.includes(l.id))).join('')+'</fieldset>';
}
ACT['candidate-add']=el=>{
  if(!recruiter())return;
  const options=availableJobs().map(j=>[j.id,j.title]);
  if(!options.length)return toast('Hãy đăng tin tuyển dụng trước.');
  sheet('Thêm ứng viên',form('candidate-save',candidateFields({})+field('Ứng tuyển vào',select('job',options,el.dataset.id,'required'))+fileField('CV'),'Thêm ứng viên'));
};
ACT['candidate-edit']=el=>{
  const c=person(el.dataset.id);
  if(c&&recruiter())sheet('Sửa thông tin',form('candidate-save',candidateFields(c,true),'Lưu thay đổi',c.id));
};
ACT['candidate-apply']=el=>{
  const a=application(el.dataset.id),c=a&&person(a.candidate);
  if(!recruiter()||!c)return;
  const options=availableJobs().filter(j=>!db().applications.some(x=>x.candidate===c.id&&x.job===j.id)).map(j=>[j.id,j.title]);
  if(!options.length)return toast('Ứng viên đã ứng tuyển các tin đang nhận hồ sơ.');
  sheet('Thêm vào tin khác',form('candidate-other',field('Tin tuyển dụng',select('job',options,'','required')),'Tạo hồ sơ ứng tuyển',c.id));
};
function addApplication(company,c,j,cover='',fresh=false) {
  const a={id:newId(),candidate:c.id,job:j.id,stage:0,date:DEMO_DAY,rejected:'',fresh,employee:'',cover};
  company.applications.unshift(a);
  return a;
}
FORM['candidate-other']=(el,fd)=>{
  const c=person(el.dataset.id),j=availableJobs().find(row=>row.id===fd.get('job'));
  if(!recruiter()||!c||!j||db().applications.some(a=>a.candidate===c.id&&a.job===j.id))return;
  const a=addApplication(db(),c,j);
  log(a,'Đã thêm hồ sơ vào '+j.title+'.');save();closeSheet();navigate(appLink(a));toast('Đã thêm hồ sơ ứng tuyển.');
};
FORM['candidate-save']=async(el,fd)=>{
  if(!recruiter())return;
  const data=Object.fromEntries(fd), previous=person(el.dataset.id);
  const candidateData={name:data.name.trim(),email:data.email.trim().toLowerCase(),phone:data.phone,location:data.location,headline:data.headline,
    source:data.source,sourceNote:data.sourceNote,labels:fd.getAll('labels')};
  if(!candidateData.name)return formError(el,'Vui lòng nhập họ tên.','name');
  const existing=db().candidates.find(c=>c.email&&c.email.toLowerCase()===candidateData.email&&c!==previous);
  if(previous){
    if(existing)return formError(el,'Email này đã thuộc một ứng viên khác.','email');
    Object.assign(previous,candidateData);return update('Đã lưu hồ sơ ứng viên.');
  }
  const j=availableJobs().find(row=>row.id===data.job),error=fileError(data.file);
  if(!j)return formError(el,'Vui lòng chọn tin đang tuyển hoặc tạm dừng.','job');
  if(error)return formError(el,error,'file');
  if(existing&&db().applications.some(a=>a.candidate===existing.id&&a.job===j.id))return formError(el,'Ứng viên này đã ứng tuyển tin '+j.title+'.','job');
  const commit=async()=>{
    const c=existing||{id:newId(),...candidateData,files:[],primary:''};
    if(data.file?.name){const record=await addFile(data.file);c.files.push(record);if(!c.primary)c.primary=record.id;}
    if(!existing)db().candidates.push(c);
    const a=addApplication(db(),c,j);
    log(a,'Đã thêm hồ sơ vào '+j.title+'.');update('Đã thêm '+c.name+'.');
  };
  if(existing)confirmBox('Email này thuộc '+existing.name+'.','Thêm hồ sơ ứng tuyển vào tin đã chọn cho người này?','Dùng hồ sơ có sẵn',()=>commit().catch(()=>toast('Không lưu được tệp.')));
  else await commit();
};
ACT['candidate-menu']=el=>{
  const a=application(el.dataset.id);
  if(!a||!recruiter())return;
  const c=person(a.candidate);
  sheet(c.name,'<div class="stack">'+link('Mở hồ sơ',appLink(a))+
    (a.rejected?btn('Khôi phục','restore',a.id):'<label class="field">Chuyển vòng'+select('stage',db().stages.map((s,i)=>[i,s]),a.stage,'data-change="stage" data-id="'+a.id+'" '+(a.employee?'disabled':''))+'</label>')+
    btn('Lên lịch phỏng vấn','interview-new',a.id)+btn('Soạn email','email',a.id)+(!a.rejected?btn('Loại ứng viên','reject',a.id,'danger'):'')+'</div>');
};
function moveStage(a,stage,beforeId='') {
  if(!recruiter()||!a||a.rejected||!Number.isInteger(stage)||stage<0||stage>4)return;
  const previous=a.stage;
  const commit=()=>{
    a.stage=stage;
    if(beforeId&&beforeId!==a.id){
      const i=db().applications.findIndex(row=>row.id===a.id);
      db().applications.splice(i,1);
      const before=db().applications.findIndex(row=>row.id===beforeId);
      db().applications.splice(before<0?db().applications.length:before,0,a);
    }
    if(previous!==stage)log(a,'Chuyển vòng: '+db().stages[previous]+' → '+db().stages[stage]+'.');
    update();
    const next=stage===2&&!db().interviews.some(i=>i.application===a.id&&!i.cancelled)?{label:'Lên lịch ngay',run:()=>interviewEditor(a.id)}:
      stage===3?{label:'Soạn email đề nghị',run:()=>emailEditor(a.id,'mail1')}:undefined;
    toast('Đã chuyển '+person(a.candidate).name+' sang '+db().stages[stage]+'.',next);
  };
  if(stage===4&&previous!==4)confirmBox('Đánh dấu '+person(a.candidate).name+' đã nhận việc?','Số đã nhận của tin sẽ được cập nhật.','Đánh dấu nhận việc',commit);
  else commit();
}
CHANGE.stage=el=>moveStage(application(el.dataset.id),Number(el.value));
const REASONS=['Chưa đủ kinh nghiệm','Không đạt phỏng vấn','Mức lương không phù hợp','Ứng viên rút hồ sơ','Không liên lạc được','Khác'];
ACT.reject=el=>{
  const a=application(el.dataset.id);
  if(!recruiter()||!a)return;
  sheet('Loại '+person(a.candidate).name+'?',form('reject',field('Lý do',select('reason',REASONS,''))+field('Ghi thêm',area('detail','','maxlength="200"'))+
    check('email','1','Soạn email từ chối sau khi loại'),'Loại ứng viên',a.id));
};
FORM.reject=(el,fd)=>{
  const a=application(el.dataset.id);
  if(!recruiter()||!a)return;
  a.rejected=[fd.get('reason'),fd.get('detail').trim()].filter(Boolean).join('. ');
  a.rejectedDate=DEMO_DAY;log(a,'Đã loại: '+a.rejected);update();
  toast('Đã loại '+person(a.candidate).name+'.',{label:'Hoàn tác',run:()=>restore(a)});
  if(fd.has('email'))emailEditor(a.id,a.stage<2?'mail2':'mail3');
};
function restore(a) {
  if(!recruiter()||!a?.rejected)return;
  a.rejected='';db().applications=[a,...db().applications.filter(row=>row!==a)];
  log(a,'Đã khôi phục hồ sơ.');update('Đã khôi phục hồ sơ.');
}
ACT.restore=el=>restore(application(el.dataset.id));
ACT['candidate-delete']=el=>{
  const c=person(el.dataset.id);
  if(!recruiter()||!c)return;
  
  confirmBox('Xoá '+c.name+'?','Hồ sơ ứng tuyển, lịch và phiếu của ứng viên sẽ được gỡ.','Xoá ứng viên',()=>{
    const ids=new Set(db().applications.filter(a=>a.candidate===c.id).map(a=>a.id));
    const interviews=new Set(db().interviews.filter(i=>ids.has(i.application)).map(i=>i.id));
    db().scores=db().scores.filter(s=>!interviews.has(s.interview));
    db().interviews=db().interviews.filter(i=>!ids.has(i.application));
    db().tasks=db().tasks.filter(t=>!ids.has(t.application));
    db().activity=db().activity.filter(x=>x.candidate!==c.id);
    db().applications=db().applications.filter(a=>!ids.has(a.id));
    db().candidates=db().candidates.filter(row=>row!==c);save();closeSheet();navigate('#/candidates');toast('Đã xoá ứng viên.');
  });
};
function candidateDetail(id,q) {
  const rows=visibleApps().filter(a=>a.candidate===id), c=person(id);
  if(!rows.length||!c)return notFound('ứng viên');
  const a=rows.find(row=>row.id===q.get('app'))||rows[0], tab=['interviews','scores'].includes(q.get('tab'))?q.get('tab'):'activity', cv=match(c.files,c.primary);
  if(a.fresh){a.fresh=false;save();}
  let body='';
  if(tab==='activity'){
    body=form('note',field('Ghi chú',area('note','','required maxlength="2000"')),'Thêm ghi chú',a.id)+
      '<div class="timeline">'+db().activity.filter(x=>x.candidate===id).map(x=>'<div class="line">'+avatar(userName(x.user))+'<div><strong>'+esc(userName(x.user))+'</strong><p>'+esc(x.text)+'</p><small>'+date(x.date)+'</small></div></div>').join('')+'</div>';
  }else if(tab==='interviews'){
    const interviews=visibleInterviews().filter(i=>i.application===a.id);
    body=interviews.length?interviews.map(interviewRow).join(''):empty('Chưa có buổi phỏng vấn.');
  }else if(tab==='scores')body=scorePanel(a,q);
  return pageTitle(c.name,c.headline,link('Danh sách','#/pipeline?view=list')+btn('Sửa thông tin','candidate-edit',id,'','pencil')+
      '<details class="menu"><summary class="button" aria-label="Thao tác hồ sơ">'+ic('more')+'</summary><div>'+
      btn('Thêm vào tin khác','candidate-apply',a.id)+btn('Xoá hồ sơ','candidate-delete',id,'danger')+'</div></details>')+
    '<div class="contact">'+avatar(c.name)+'<div><b>'+esc(c.email||'Chưa có email')+'</b><p class="muted">'+esc([c.phone,c.location,c.source].filter(Boolean).join(', '))+'</p>'+candidateLabels(c)+'</div></div>'+
    tabStrip(rows.map(row=>[row.id,job(row.job).title,appLink(row,tab)]),a.id)+
    (a.rejected?'<div class="notice">Đã loại ở vòng '+esc(db().stages[a.stage])+' ngày '+date(a.rejectedDate||DEMO_DAY)+'. Lý do: '+esc(a.rejected)+
      (recruiter()?btn('Khôi phục','restore',a.id):'')+'</div>':'')+
    '<div class="toolbar">'+(!a.rejected?select('stage',db().stages.map((stage,i)=>[i,stage]),a.stage,'aria-label="Vòng tuyển dụng" data-change="stage" data-id="'+a.id+'"')+
      btn('Lên lịch phỏng vấn','interview-new',a.id,'','calendar')+btn('Loại','reject',a.id):'')+btn('Soạn email','email',a.id,'','mail')+'</div>'+
    '<div class="split candidate-detail"><section class="panel"><div class="line"><h2 class="grow">CV</h2>'+(recruiter()?btn('Tải CV mới','upload',id):'')+'</div>'+
      (cv?/\.pdf$/i.test(cv.name)?'<iframe class="preview" title="Xem trước CV PDF" data-preview="candidate/'+id+'/'+cv.id+'"></iframe>':
        '<p>Không xem trước được tệp Word.</p>'+btn('Tải về','file-download','candidate/'+id+'/'+cv.id):empty('Chưa có CV.'))+
      '<h3>Tệp</h3>'+filesList(c,'candidate')+'</section><section class="panel">'+
      tabStrip([['activity','Hoạt động'],['interviews','Phỏng vấn'],['scores','Đánh giá']].map(([k,label])=>[k,label,appLink(a,k)]),tab)+body+'</section></div>';
}
ACT.upload=el=>{
  if(!recruiter())return;
  sheet('Tải CV mới',form('upload',fileField('CV',false,true),'Tải lên',el.dataset.id));
};
FORM.upload=async(el,fd)=>{
  const c=person(el.dataset.id), file=fd.get('file'), error=fileError(file);
  if(!recruiter()||!c)return;
  if(error)return formError(el,error,'file');
  const record=await addFile(file);
  c.files.push(record);c.primary=record.id;update('Đã tải CV mới.');
};
FORM.note=(el,fd)=>{
  const a=visibleApps().find(x=>x.id===el.dataset.id), text=fd.get('note').trim();
  if(!a||!text)return formError(el,'Vui lòng nhập nội dung ghi chú.','note');
  log(a,text);update('Đã thêm ghi chú.');
};
const average = ratings => ratings.reduce((sum,n)=>sum+n,0)/ratings.length;
function visibleScores(i) {
  const scores=db().scores.filter(s=>s.interview===i.id);
  return scores;
}
function appScores(a) {
  return visibleInterviews().filter(i=>i.application===a.id&&!i.cancelled).flatMap(visibleScores);
}
function scorePanel(a,q) {
  const interviews=visibleInterviews().filter(i=>i.application===a.id&&!i.cancelled);
  const i=interviews.find(x=>x.id===q.get('interview'))||interviews.at(-1);
  if(!i)return empty('Chưa có buổi phỏng vấn để đánh giá.');
  const scores=visibleScores(i), mine=scores.find(s=>s.user===state.user);
  const summary=scores.length?'Điểm trung bình '+(scores.reduce((sum,s)=>sum+average(s.ratings),0)/scores.length).toLocaleString('vi-VN',{maximumFractionDigits:1}):'Chưa có điểm';
  return '<div class="toolbar"><strong>'+summary+'</strong>'+chip(scores.length+' phiếu','blue')+'</div>'+
    tabStrip(interviews.map(x=>[x.id,x.title+' '+date(x.date).slice(0,5),appLink(a,'scores')+'&interview='+x.id]),i.id)+
    btn(mine?'Sửa phiếu':'Thêm phiếu đánh giá','score',i.id,'primary')+
    scores.map(s=>'<details class="score-row"><summary>'+nameRow(userName(s.user),'')+chip(average(s.ratings).toLocaleString('vi-VN')+' / 5','green')+chip(s.result,'gray')+'</summary>'+
      s.criteria.map((name,index)=>'<div class="line"><b class="grow">'+esc(name)+'</b>'+chip(s.ratings[index]+' / 5','blue')+'<small>'+esc(s.comments[index])+'</small></div>').join('')+'<p>'+esc(s.note)+'</p></details>').join('');
}
function scoreForm(i,old) {
  const labels=old?.criteria||job(application(i.application).job).criteria;
  const rows=labels.map((label,index)=>'<fieldset class="rating"><legend>'+esc(label)+'</legend><div class="points">'+[1,2,3,4,5].map(value=>
    '<label><input type="radio" name="rating'+index+'" required value="'+value+'" '+(old?.ratings[index]===value?'checked':'')+'><span>'+value+'</span></label>').join('')+'</div>'+
    field('Nhận xét tiêu chí',input('comment'+index,old?.comments[index]))+'</fieldset>').join('');
  return form('score',rows+field('Nhận xét chung',area('note',old?.note))+field('Kết luận',select('result',[['','Chọn kết luận'],'Đạt','Cân nhắc','Không đạt'],old?.result,'required')),old?'Lưu phiếu':'Nộp phiếu',i.id);
}
ACT.score=el=>{
  const i=visibleInterviews().find(x=>x.id===el.dataset.id&&!x.cancelled);
  if(i)sheet('Phiếu đánh giá',scoreForm(i,db().scores.find(s=>s.interview===i.id&&s.user===state.user)));
};
FORM.score=(el,fd)=>{
  const i=visibleInterviews().find(x=>x.id===el.dataset.id&&!x.cancelled);
  if(!i)return;
  const old=db().scores.find(s=>s.interview===i.id&&s.user===state.user), a=application(i.application);
  const criteria=old?.criteria||[...job(a.job).criteria], ratings=criteria.map((_,index)=>Number(fd.get('rating'+index)));
  if(ratings.some(n=>n<1||n>5))return formError(el,'Vui lòng chấm đủ '+criteria.length+' tiêu chí.');
  const payload={criteria,ratings,comments:criteria.map((_,index)=>fd.get('comment'+index)),note:fd.get('note'),result:fd.get('result')};
  if(old)Object.assign(old,payload);else db().scores.push({id:newId(),interview:i.id,user:state.user,...payload});
  const task=db().tasks.find(t=>t.interview===i.id&&t.user===state.user);
  if(task)task.done=true;
  log(a,'Đã nộp phiếu đánh giá cho '+i.title+'.');save();closeSheet();navigate(appLink(a,'scores')+'&interview='+i.id);toast('Đã nộp phiếu đánh giá.');
};

function interviewEditor(appId,old) {
  if(!recruiter())return;
  const a=application(appId), c=a&&person(a.candidate);
  const active=visibleApps().filter(row=>!row.rejected);
  if(!c&&!active.length)return toast('Hãy thêm ứng viên trước khi lên lịch.');
  const i=old||{title:'Phỏng vấn vòng '+(1+db().interviews.filter(x=>x.application===appId&&!x.cancelled).length),date:DEMO_DAY,time:'09:00',duration:60,format:'Trực tiếp',team:[]};
  sheet(old?'Sửa lịch phỏng vấn':'Lên lịch phỏng vấn',form('interview-save',
    (c?'<p><strong>'+esc(c.name)+'</strong>, '+esc(job(a.job).title)+'</p>'+input('application',appId,'type="hidden"'):
      field('Ứng viên',select('application',active.map(x=>[x.id,person(x.candidate).name+' – '+job(x.job).title]),'','required')))+
    field('Tên vòng',input('title',i.title,'required'))+'<div class="two">'+field('Ngày',input('date',i.date,'required type="date"'))+
      field('Giờ bắt đầu',input('time',i.time,'required type="time"'))+'</div>'+
    field('Thời lượng (phút)',select('duration',[30,45,60,90],i.duration))+field('Hình thức',select('format',['Trực tiếp','Trực tuyến','Điện thoại'],i.format,'data-change="interview-format"'))+
    field(i.format==='Trực tuyến'?'Liên kết họp':i.format==='Điện thoại'?'Số điện thoại':'Địa điểm',input('location',i.location))+
    field('Người phỏng vấn',input('interviewerNames',interviewerNames(i),'placeholder="Ví dụ Nguyễn Minh Anh, Trần Thu Hà" maxlength="150"'))+
    '<p class="notice" id="interview-conflict" hidden></p>'+
    field('Ghi chú',area('note',i.note))+check('email','1','Soạn email mời sau khi lưu'),
    'Lưu lịch',old?.id||''));
}
ACT['interview-new']=el=>interviewEditor(el.dataset.id);
ACT['interview-edit']=el=>{
  const i=match(db().interviews,el.dataset.id);
  if(i&&!i.cancelled)interviewEditor(i.application,i);
};
CHANGE['interview-format']=el=>{
  const label=el.form.elements.location.closest('.field').firstElementChild;
  label.textContent={ 'Trực tiếp':'Địa điểm','Trực tuyến':'Liên kết họp','Điện thoại':'Số điện thoại' }[el.value];
};
const interviewerNames = i => i.interviewerNames??i.team.filter(id=>id!==state.user).map(userName).join(', ');
function interviewConflict(el) {
  const data=new FormData(el), start=minutes(data.get('time')), end=start+Number(data.get('duration'));
  const warning=db().interviews.some(i=>i.id!==el.dataset.id&&!i.cancelled&&i.date===data.get('date')&&minutes(i.time)<end&&minutes(i.time)+i.duration>start);
  const notice=$('#interview-conflict',el);notice.hidden=!warning;notice.textContent=warning?'Khung giờ trùng một buổi phỏng vấn trong lịch.':'';
}
FORM['interview-save']=(el,fd)=>{
  if(!recruiter())return;
  const data=Object.fromEntries(fd), old=match(db().interviews,el.dataset.id), a=application(data.application);
  if(!a||a.rejected)return formError(el,'Vui lòng chọn ứng viên đang xét.','application');
  if(!data.title.trim())return formError(el,'Vui lòng nhập tên vòng.','title');
  if(minutes(data.time)+Number(data.duration)>=1440)return formError(el,'Giờ kết thúc cần nằm trong cùng ngày.','time');
  const i=old||{id:newId(),cancelled:false,team:[]};
  Object.assign(i,{application:a.id,title:data.title.trim(),date:data.date,time:data.time,format:data.format,
    location:data.location.trim(),note:data.note.trim(),interviewerNames:data.interviewerNames.trim(),duration:Number(data.duration)});
  if(!old)db().interviews.push(i);
  if(a.stage<2)a.stage=2;
  log(a,(old?'Đã sửa lịch ngày ':'Đã lên lịch phỏng vấn ngày ')+date(i.date)+' '+i.time+'.');
  update('Đã lưu lịch.');
  if(fd.has('email'))emailEditor(a.id,'mail0',i);
};
ACT['interview-cancel']=el=>{
  const i=match(db().interviews,el.dataset.id);
  if(!i||!recruiter())return;
  confirmBox('Huỷ buổi phỏng vấn này?','Buổi này sẽ có trạng thái đã huỷ.','Huỷ buổi',()=>{
    i.cancelled=true;db().tasks=db().tasks.filter(t=>t.interview!==i.id);
    log(application(i.application),'Đã huỷ buổi phỏng vấn '+date(i.date)+'.');update('Đã huỷ buổi.');
  });
};
function interviewRow(i) {
  const a=application(i.application), c=person(a.candidate);
  return '<div class="line interview-row"><span class="day-badge">'+date(i.date).slice(0,5)+'</span>'+
    '<button type="button" class="plain grow" data-action="interview-open" data-id="'+i.id+'"><strong>'+esc(c.name)+'</strong>'+
    '<small>'+esc(job(a.job).title)+' · '+esc(i.format)+'</small></button><span>'+i.time+'–'+endTime(i)+'</span>'+
    (i.cancelled?chip('Đã huỷ','gray'):'')+'</div>';
}
ACT['interview-open']=el=>{
  const i=visibleInterviews().find(x=>x.id===el.dataset.id);
  if(!i)return;
  const a=application(i.application), names=interviewerNames(i);
  sheet(i.title,'<div class="stack"><a href="'+appLink(a)+'">'+esc(person(a.candidate).name)+'</a><p>'+date(i.date)+' '+i.time+'–'+endTime(i)+' · '+esc(i.format)+'</p>'+
    (names?'<p>'+esc(names)+'</p>':'')+(i.location?'<p>'+esc(i.location)+'</p>':'')+(i.note?'<p>'+esc(i.note)+'</p>':'')+
    '<div class="actions">'+(!i.cancelled?btn('Sửa lịch','interview-edit',i.id)+btn('Soạn email mời','email-interview',i.id)+
    btn('Đánh giá','score',i.id)+btn('Huỷ buổi','interview-cancel',i.id,'danger'):chip('Đã huỷ','gray'))+'</div></div>');
};
function weekDays(day) {
  const focus=/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))?day:DEMO_DAY;
  const dow=new Date(focus+'T12:00:00Z').getUTCDay(), start=offset(focus,-((dow+6)%7));
  return Array.from({length:7},(_,i)=>offset(start,i));
}
function interviewScreen(q) {
  const week=weekDays(q.get('date')||DEMO_DAY), tab=['calendar','grid'].includes(q.get('tab'))?'calendar':'list';
  const rows=visibleInterviews().filter(i=>i.date>=week[0]&&i.date<=week[6]).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const href=(day,view=tab)=>'#/interviews?date='+day+'&tab='+view;
  const grid='<div class="scroll"><div class="interview-calendar">'+week.map((day,index)=>'<section class="panel '+(day===DEMO_DAY?'today':'')+'"><h3>'+
    ['T2','T3','T4','T5','T6','T7','CN'][index]+' '+date(day).slice(0,5)+'</h3>'+rows.filter(i=>i.date===day).map(i=>
    btn(i.time+' '+person(application(i.application).candidate).name+(i.cancelled?' · Đã huỷ':''),'interview-open',i.id,'calendar-event tint-'+(i.cancelled?'gray':'blue'))).join('')+'</section>').join('')+'</div></div>';
  return pageTitle('Lịch phỏng vấn','',btn('Lên lịch phỏng vấn','interview-new','','primary','calendar'))+
    '<div class="toolbar">'+link('Tuần trước',href(offset(week[0],-7)))+'<strong>'+date(week[0]).slice(0,5)+' – '+date(week[6])+'</strong>'+
    link('Tuần sau',href(offset(week[0],7)))+link('Tuần này',href(DEMO_DAY))+'</div>'+
    tabStrip([['list','Danh sách',href(week[0],'list')],['calendar','Theo lịch',href(week[0],'calendar')]],tab)+
    (tab==='calendar'?grid:rows.length?week.map(day=>{
      const group=rows.filter(i=>i.date===day);return group.length?'<section class="panel interview-day"><h3>'+date(day)+'</h3>'+group.map(interviewRow).join('')+'</section>':'';
    }).join(''):empty('Tuần này chưa có buổi phỏng vấn.'));
}
function emailEditor(appId,templateId='mail0',interview) {
  const a=application(appId);
  if(!a||!recruiter())return;
  const c=person(a.candidate),j=job(a.job),i=interview||db().interviews.find(row=>row.application===a.id&&!row.cancelled);
  const t=match(db().templates,templateId)||db().templates[0];
  const values={ten_ung_vien:c.name,vi_tri:j.title,cong_ty:db().name,thoi_gian:i?date(i.date)+' '+i.time:'[ngày giờ]',dia_diem:i?.location||'[địa điểm]'};
  const fill=text=>text.replace(/\{(\w+)\}/g,(tag,key)=>values[key]||tag);
  sheet('Soạn email',form('email-copy',field('Mẫu email',select('template',db().templates.map(x=>[x.id,x.name]),t.id,'data-change="email-template" data-id="'+a.id+'/'+(i?.id||'')+'"'))+
    field('Tiêu đề',input('subject',fill(t.subject)))+field('Nội dung',area('body',fill(t.body),'rows="8"'))+
    (c.email?'<div class="actions"><button class="button primary" type="submit" value="copy">Sao chép nội dung</button><button class="button" type="submit" value="mail">Mở trong ứng dụng email</button></div>':'<p class="notice">Ứng viên chưa có email.</p><button type="button" class="button" disabled>Sao chép nội dung</button><button type="button" class="button" disabled>Mở trong ứng dụng email</button>'),'',a.id));
}
ACT.email=el=>emailEditor(el.dataset.id);
ACT['email-interview']=el=>{const i=match(db().interviews,el.dataset.id);if(i)emailEditor(i.application,'mail0',i);};
CHANGE['email-template']=el=>{const [id,interview]=el.dataset.id.split('/');emailEditor(id,el.value,match(db().interviews,interview));};
FORM['email-copy']=(el,fd,button)=>{
  const a=application(el.dataset.id), c=a&&person(a.candidate);
  if(!recruiter()||!c?.email)return;
  const subject=fd.get('subject'), body=fd.get('body'), t=match(db().templates,fd.get('template'));
  if(button?.value==='mail')location.href='mailto:'+encodeURIComponent(c.email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  else if(!copyText(body))return formError(el,'Không sao chép được. Bạn có thể chọn và sao chép nội dung trong ô.');
  log(a,'Đã soạn email: '+t.name+'.');save();toast(button?.value==='mail'?'Đã mở ứng dụng email.':'Đã sao chép.');
};
