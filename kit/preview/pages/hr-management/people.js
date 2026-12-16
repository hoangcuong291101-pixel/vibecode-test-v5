const SETTINGS = [['email-templates','Mẫu email'],['departments','Phòng ban'],['labels','Nhãn ứng viên']];
const COLOR_NAMES = ['Xanh dương','Tím','Xanh ngọc','Xanh lá','Cam','Vàng','Đỏ','Xám'];
function settingsScreen(tab) {
  if(tab==='careers'||tab==='company')return careersSettings();
  const key=tab||'email-templates', section=SETTINGS.find(([id])=>id===key);
  if(!section)return notFound('mục cài đặt');
  const d=db(), label=key==='departments'?'phòng ban':'nhãn';
  const body=key==='email-templates'?d.templates.map(t=>'<div class="line"><span class="grow"><strong>'+esc(t.name)+'</strong><small>'+esc(t.subject)+'</small></span>'+
    btn('Sửa mẫu','template-edit',t.id)+'</div>').join(''):
    '<div class="toolbar">'+btn('Thêm '+label,'taxonomy',key+'/','primary','plus')+'</div>'+
    '<div class="lines">'+d[key].map(item=>'<div class="line"><span class="grow">'+chip(item.name,item.color)+'</span>'+
      iconBtn('Sửa '+item.name,'taxonomy',key+'/'+item.id,'pencil')+iconBtn('Xoá '+item.name,'taxonomy-delete',key+'/'+item.id,'trash')+'</div>').join('')+'</div>';
  return pageTitle('Cài đặt')+tabStrip(SETTINGS.map(([id,title])=>[id,title,'#/settings/'+id]),key)+'<section class="panel">'+body+'</section>';
}
const recruitmentTabs = active => tabStrip([['jobs','Vị trí tuyển dụng','#/jobs'],['careers','Trang tuyển dụng','#/jobs/careers']],active);
const careerPath = (d,j) => '#/careers/'+encodeURIComponent(d.slug)+(j?'/'+encodeURIComponent(j.id):'');
const imageField = (fieldName,title,image) => field(title,'<input type="file" name="'+fieldName+'" accept="image/jpeg,image/png,image/webp">')+
  (image?'<img class="media-preview '+fieldName+'" data-career-image="'+esc(image.id)+'" alt="'+esc(title)+'" hidden>'+
    check('remove-'+fieldName,'1','Gỡ ảnh hiện tại'):'');

function careersSettings() {
  const d=db(), path=careerPath(d);
  return pageTitle('Tin tuyển dụng','',link('Xem trước',path+'?preview=1','primary'))+recruitmentTabs('careers')+
    '<div class="split career-settings"><section class="panel"><h2>Thông tin công ty</h2>'+form('careers-settings',
      field('Tên công ty',input('name',d.name,'required maxlength="100"'))+field('Giới thiệu công ty',area('intro',d.intro,'rows="4" maxlength="2500"'))+
      field('Email tuyển dụng',input('email',d.email,'type="email" maxlength="120"'))+
      imageField('logo','Logo công ty',d.logo)+imageField('cover','Ảnh bìa',d.cover)+
      '<p class="muted">Ảnh JPG, PNG hoặc WebP, tối đa 5 MB mỗi ảnh.</p>'+check('enabled','1','Mở trang tuyển dụng công khai',d.enabled),'Lưu trang tuyển dụng')+
    '</section><section class="panel career-share"><h2>Chia sẻ tuyển dụng</h2><p class="muted">'+userJobs().filter(activeOffers).length+' vị trí đang tuyển</p>'+
    '<div class="stack">'+shareActions(d,null)+(d.enabled?link('Mở trang công khai',path):'<p class="muted">Trang đang tắt công khai.</p>')+'</div></section></div>';
}
FORM['careers-settings']=async(el,fd)=>{
  if(!recruiter())return;
  const d=db(), name=fd.get('name').trim(), images={};
  if(!name)return formError(el,'Vui lòng nhập tên công ty.','name');
  for(const key of ['logo','cover']){
    const file=fd.get(key);
    if(file?.name&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024))
      return formError(el,'Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.',key);
  }
  for(const key of ['logo','cover']){
    const file=fd.get(key);
    images[key]=file?.name?await addFile(file):fd.has('remove-'+key)?null:d[key];
  }
  Object.assign(d,{name,intro:fd.get('intro').trim(),email:fd.get('email').trim(),enabled:fd.has('enabled'),...images});
  update('Đã lưu trang tuyển dụng.');
};
function shareActions(d,j) {
  const id=j?.id||'';
  return '<div class="actions">'+btn('Sao chép nội dung','share-text',id,'','copy')+
    (d.enabled&&(!j||activeOffers(j))?btn('Sao chép liên kết','share-link',id,'','copy')+btn('Sao chép cả hai','share-both',id,'','copy'):'')+'</div>';
}
function recruitmentText(d,j) {
  if(!j)return [d.name+' đang tuyển',d.intro,...d.jobs.filter(activeOffers).map(item=>item.title+' · '+item.location+' · '+item.employment)].filter(Boolean).join('\n');
  return [d.name+' tuyển '+j.title,[j.location,j.employment,j.visible?jobPay(j,true):''].filter(Boolean).join(' · '),
    j.deadline?'Hạn nộp '+date(j.deadline):'',j.description,j.requirements?'Yêu cầu\n'+j.requirements:'',
    j.benefits?'Quyền lợi\n'+j.benefits:''].filter(Boolean).join('\n\n');
}
for(const kind of ['text','link','both']){
  ACT['share-'+kind]=el=>{
    if(!recruiter())return;
    const d=db(), j=el.dataset.id?job(el.dataset.id):null;
    if(el.dataset.id&&!j)return;
    if(kind!=='text'&&(!d.enabled||(j&&!activeOffers(j))))return;
    const parts=[];
    if(kind!=='link')parts.push(recruitmentText(d,j));
    if(kind!=='text')parts.push(url(careerPath(d,j)));
    toast(copyText(parts.join('\n\n'))?'Đã sao chép.':'Không sao chép được.');
  };
}
let careerImageUrls=[];
function loadCareerImages() {
  careerImageUrls.forEach(href=>URL.revokeObjectURL(href));careerImageUrls=[];
  $$('[data-career-image]').forEach(async image=>{
    try {
      const blob=await fileStore(image.dataset.careerImage);
      if(blob&&image.isConnected){
        const href=URL.createObjectURL(blob);careerImageUrls.push(href);
        image.src=href;image.hidden=false;
      }
    } catch { /* Giữ ảnh nền và logo mặc định. */ }
  });
}
ACT.taxonomy=el=>{
  const [key,id]=el.dataset.id.split('/');
  if(!(key==='departments'?recruiter():key==='labels'&&recruiter()))return;
  const record=match(db()[key],id)||{};
  sheet((id?'Sửa ':'Thêm ')+(key==='departments'?'phòng ban':'nhãn'),form('taxonomy',field('Tên',input('name',record.name,'required maxlength="60"'))+
    field('Màu',select('color',TINTS.map((t,i)=>[t,COLOR_NAMES[i]]),record.color)),'Lưu',el.dataset.id));
};
FORM.taxonomy=(el,fd)=>{
  const [key,id]=el.dataset.id.split('/');
  if(!(key==='departments'?recruiter():key==='labels'&&recruiter()))return;
  const name=fd.get('name').trim(), color=fd.get('color');
  if(!name||db()[key].some(row=>row.id!==id&&normalize(row.name)===normalize(name)))return formError(el,'Nhập một tên chưa được dùng.','name');
  const old=match(db()[key],id);
  if(old)Object.assign(old,{name,color});else db()[key].push({id:newId(),name,color});
  update('Đã lưu '+(key==='departments'?'phòng ban.':'nhãn.'));
};
ACT['taxonomy-delete']=el=>{
  const [key,id]=el.dataset.id.split('/');
  if(!(key==='departments'?recruiter():key==='labels'&&recruiter()))return;
  const row=match(db()[key],id);
  if(!row)return;
  if(key==='departments'&&db().jobs.some(x=>x.department===id))return toast('Phòng ban đang được dùng trong tin tuyển dụng.');
  confirmBox('Xoá '+row.name+'?','Mục này sẽ được gỡ khỏi danh sách.','Xoá',()=>{
    db()[key]=db()[key].filter(x=>x!==row);
    if(key==='labels')db().candidates.forEach(c=>{c.labels=c.labels.filter(x=>x!==id);});
    update('Đã xoá.');
  });
};
ACT['template-edit']=el=>{
  if(!recruiter())return;
  const t=match(db().templates,el.dataset.id);
  if(!t)return;
  sheet('Sửa mẫu email',form('template-edit',field('Tên mẫu',input('name',t.name,'required'))+field('Tiêu đề',input('subject',t.subject,'required'))+
    '<div class="actions">'+Object.entries(MAIL_VARS).map(([key,label])=>btn(label,'insert-variable',key)).join('')+'</div>'+
    field('Nội dung',area('body',t.body,'required rows="10"')),'Lưu mẫu',t.id));
};
ACT['insert-variable']=el=>{
  const field=$('.sheet textarea');
  field.setRangeText('{'+el.dataset.id+'}',field.selectionStart,field.selectionEnd,'end');field.focus();
};
FORM['template-edit']=(el,fd)=>{
  if(!recruiter())return;
  Object.assign(match(db().templates,el.dataset.id),Object.fromEntries(fd));update('Đã lưu mẫu email.');
};
