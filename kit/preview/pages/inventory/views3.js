/* Khách hàng, kiểm kho và phiếu in. */
function custValidate(name, phone, id) {
  var clean = phone.replace(/[\s.-]/g, '');
  if (!name) return { field:'name', error:'Hãy nhập tên khách hàng.' };
  if (clean && !/^0\d{9,10}$/.test(clean)) return { field:'phone', error:'Nhập số điện thoại Việt Nam hợp lệ.' };
  var existing = DB.customers.find(function (c) { return c.id !== id && c.phone === clean && clean; });
  if (existing) return { field:'phone', error:'Số điện thoại đã có ở khách hàng ' + existing.name + '.' };
  return { name:name, phone:clean };
}
V['/customers'] = function (r) {
  var head = pageHead('Khách hàng','Theo dõi thông tin và lịch sử mua.','<button class="btn primary pill" data-act="customerAdd">'+ico('plus')+'Thêm khách hàng</button>');
  var rows = DB.customers.map(function (c) { return { c:c, s:custStats(c) }; }).filter(function (row) {
    return norm(row.c.name+' '+row.c.phone).includes(norm(ui.cust.q.trim()));
  }).sort(function (a,b) { return ui.cust.sort==='name' ? a.c.name.localeCompare(b.c.name,'vi') : b.s.spent-a.s.spent; });
  var pg = paginate(rows,'customers'),g = gate(5);
  var tools = '<div class="toolbar row">'+searchBox('customer-q',ui.cust.q,'Tìm theo tên hoặc số điện thoại')+
    '<select class="input" data-ch="customerSort" aria-label="Sắp xếp"><option value="spent">Chi tiêu cao nhất</option><option value="name" '+(ui.cust.sort==='name'?'selected':'')+'>Tên khách hàng</option></select></div>';
  return head+tools+'<div class="card">'+(g||(!rows.length?emptyBox({t:'Không tìm thấy khách hàng.'},'user'):
    '<div class="tbl-wrap"><table><thead><tr><th>Khách hàng</th><th>Điện thoại</th><th class="num">Hoá đơn</th><th class="num">Điểm tích luỹ</th><th class="num">Tổng chi tiêu</th><th>Lần mua gần nhất</th></tr></thead><tbody>'+
      pg.rows.map(function (x) { return '<tr class="click" data-act="openCustomer" data-id="'+x.c.id+'"><td class="cell-name">'+lav(x.c.name,x.c.id,'round')+
        ' <a href="#/customers?id='+x.c.id+'">'+esc(x.c.name)+'</a></td><td>'+esc(fmtPhone(x.c.phone))+'</td><td class="num">'+x.s.cnt+'</td><td class="num">'+fmtN(x.s.points)+'</td><td class="num">'+
        vnd(x.s.spent)+'</td><td>'+(x.s.last?fd(x.s.last):'Chưa mua')+'</td></tr>'; }).join('')+'</tbody></table></div>'+pager('customers',pg)))+'</div>';
};
A['in:customer-q'] = function (el) { ui.cust.q=el.value;resetPage('customers');render(); };
A.customerSort = function (el) { ui.cust.sort=el.value;resetPage('customers');render(); };
A.openCustomer = function (el) { go('/customers',{id:el.dataset.id}); };
function customerFields(c) {
  return field('customer-name','Tên *','<input id="customer-name" class="input" value="'+esc(c.name)+'" required>')+
    field('customer-phone','Điện thoại','<input id="customer-phone" class="input" type="tel" value="'+esc(c.phone)+'">')+
    field('customer-note','Ghi chú','<textarea id="customer-note" class="input">'+esc(c.note)+'</textarea>');
}
function custSheet(c) {
  var s=custStats(c),orders=s.all.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,10);
  return {title:c.name,wide:true,body:customerFields(c)+
    '<div class="row wrap"><span class="badge">'+s.cnt+' hoá đơn</span><span class="badge">'+fmtN(s.points)+' điểm tích luỹ</span><strong>'+vnd(s.spent)+'</strong><span class="muted">Mua gần nhất: '+(s.last?fd(s.last):'Chưa mua')+'</span></div>'+
    '<h3 class="subhead">Lịch sử mua</h3>'+(orders.length?'<div class="tbl-wrap"><table><thead><tr><th>Mã hoá đơn</th><th>Ngày</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Điểm</th><th>Trạng thái</th></tr></thead><tbody>'+
      orders.map(function(o){return '<tr><td><a href="#/sales?id='+o.id+'">'+o.code+'</a></td><td>'+fd(o.ts)+'</td><td>'+o.lines.length+'</td><td>'+vnd(o.total)+'</td><td>'+(o.status==='done'?fmtN(o.points||0):'—')+'</td><td>'+orderBadge(o)+'</td></tr>';}).join('')+
      '</tbody></table></div><a class="btn" href="#/sales?customer='+c.id+'">Xem tất cả hoá đơn</a>':emptyBox({t:'Chưa có hoá đơn.'},'user')),
    foot:(('<button class="btn danger" data-act="customerDelete" data-id="'+c.id+'">Xoá</button>'))+
      '<button class="btn primary" data-act="customerSave" data-id="'+c.id+'">Lưu thay đổi</button>'};
}
A.customerAdd=function(){
  openForm({key:'customer-new',title:'Thêm khách hàng',body:customerFields({}),
    foot:'<button class="btn" data-act="closeSheet">Huỷ</button><button class="btn primary" data-act="customerSave">Thêm khách hàng</button>'});
};
A.customerSave=function(el){
  clearErrs();
  var id=Number(el.dataset.id)||0;
  var data=custValidate($('#customer-name').value.trim(),$('#customer-phone').value,id);
  if(data.error){setErr('customer-'+data.field,data.error);return;}
  var existing=cust(id);
  var record=existing||{id:DB.customers.reduce(function(max,c){return Math.max(max,c.id);},0)+1};
  Object.assign(record,{name:data.name,phone:data.phone,note:$('#customer-note').value.trim()});
  if(!existing){DB.customers.push(record);closeForm();go('/customers',{id:record.id});}
  save();toast(existing?'Đã lưu thay đổi.':'Đã thêm khách hàng.');render();
};
A.customerDelete=function(el){
  var c=cust(+el.dataset.id);
  if(!c)return;
  if(custStats(c).anyOrder){toast('Khách hàng đã có hoá đơn, không xoá được.',true);return;}
  openDialog({title:'Xoá khách hàng '+c.name+'?',ok:'Xoá',danger:true,onOk:function(){
    DB.customers=DB.customers.filter(function(x){return x!==c;});save();go('/customers');toast('Đã xoá khách hàng.');
  }});
};

function countStatus(record) {
  return badge({open:'Đang kiểm',balanced:'Đã cân bằng',cancelled:'Đã huỷ'}[record.status],
    record.status==='balanced'?'success':record.status==='cancelled'?'danger':'');
}
function stockSnapshot(product) { return {pid:product.id,sys:product.qty,counted:null}; }
function pendingCount() {
  if(!ui.pendingCount)ui.pendingCount={lines:DB.products.filter(function(p){return p.active;}).map(stockSnapshot),note:'',diff:false};
  return ui.pendingCount;
}
function countDraft(record) {
  if(ui.count?.id!==record.id)ui.count={id:record.id,lines:record.lines.map(function(line){return {...line};}),dirty:false,diff:false};
  return ui.count;
}
function currentCount() {return route().path==='/stock/counts/edit'?ui.count:pendingCount();}
function differenceCell(line) {
  if(line.counted===null)return '<span class="muted">Chưa đếm</span>';
  var delta=line.counted-line.sys;
  return '<span class="'+(delta>0?'count-up':delta<0?'count-down':'muted')+'">'+sgn(delta)+'</span>';
}
function countTable(draft,editable) {
  var lines=draft.lines.filter(function(line){return !draft.diff||line.counted!==null&&line.counted!==line.sys;});
  if(!lines.length)return emptyBox({t:draft.diff?'Không có sản phẩm lệch.':'Chưa có mặt hàng để kiểm.'},'boxes');
  return '<div class="tbl-wrap count-table"><table><thead><tr><th>Mặt hàng</th><th class="num">Tồn hệ thống</th><th class="num">Số thực tế</th><th class="num">Chênh lệch</th></tr></thead><tbody>'+
    lines.map(function(line){
      var p=prod(line.pid), name=p?.name||'Sản phẩm cũ';
      var value=editable&&p?'<input class="input count-input" id="count-in-'+p.id+'" type="number" min="0" step="1" value="'+(line.counted??'')+
        '" data-in="countValue" data-enter="countNext" data-id="'+p.id+'" aria-label="Số thực tế '+esc(name)+'">':(line.counted??'Chưa đếm');
      return '<tr><td class="cell-name">'+esc(name)+'<small class="muted">'+esc(p?.sku||'')+'</small></td><td class="num">'+line.sys+
        '</td><td class="num">'+value+'</td><td class="num" id="count-delta-'+line.pid+'">'+differenceCell(line)+'</td></tr>';
    }).join('')+'</tbody></table></div>';
}
function hasCountChanges(draft) {
  return draft.lines.some(function(line){var p=prod(line.pid);return line.counted!==null&&(!p||p.qty!==line.sys);});
}
V['/stock/counts']=function(r){
  var draft=pendingCount(), status=r.q.status||'all', rows=DB.counts.filter(function(item){return status==='all'||item.status===status;}).slice().reverse();
  return pageHead('Kiểm kho','Nhập số thực tế của các mặt hàng cần kiểm.', '<button class="btn" data-act="countRefresh">Làm mới tồn</button>'+
    '<button class="btn primary" data-act="countCreate">'+ico('plus')+'Tạo phiếu kiểm</button>')+
    '<section class="card"><div class="card-b">'+field('count-note','Ghi chú kiểm kho','<input class="input" id="count-note" data-in="countNote" value="'+esc(draft.note)+'">')+
    '</div>'+countTable(draft,true)+'</section>'+
    '<section class="card count-history"><div class="card-h"><h3>Lịch sử kiểm kho</h3></div>'+
    tabs([['all','Tất cả'],['open','Đang kiểm'],['balanced','Đã cân bằng'],['cancelled','Đã huỷ']],status,'status')+
    (gate(4)||(!rows.length?emptyBox({t:'Chưa có phiếu kiểm.'},'boxes'):
      '<div class="tbl-wrap"><table><thead><tr><th>Mã phiếu</th><th>Ngày</th><th>Ghi chú</th><th>Trạng thái</th></tr></thead><tbody>'+
      rows.map(function(item){return '<tr><td><a href="#/stock/counts/edit?id='+item.id+'">'+item.code+'</a></td><td>'+fd(item.ts)+'</td><td>'+
        esc(item.note)+'</td><td>'+countStatus(item)+'</td></tr>';}).join('')+'</tbody></table></div>'))+'</section>';
};
A['in:countNote']=function(el){pendingCount().note=el.value;};
A.countCreate=function(){
  var draft=pendingCount();
  if(!draft.lines.some(function(line){return line.counted!==null;}))return toast('Nhập số thực tế cho ít nhất một mặt hàng.',true);
  if(hasCountChanges(draft))return toast('Tồn đã thay đổi. Làm mới tồn và đếm lại mặt hàng thay đổi.',true);
  var record={id:Math.max(0,...DB.counts.map(function(item){return item.id;}))+1,code:nextCode('KK'),ts:nowTs(),
    note:draft.note.trim(),status:'open',by:me(),inDocId:0,outDocId:0,cancelReason:'',
    lines:draft.lines.map(function(line){return {...line};})};
  DB.counts.push(record);ui.pendingCount=null;save();go('/stock/counts/edit',{id:record.id});toast('Đã tạo phiếu kiểm.');
};
V['/stock/counts/edit']=function(r){
  var record=byId(DB.counts,r.q.id);
  if(!record)return pageHead('Phiếu kiểm','Chọn một phiếu trong danh sách.','<a class="btn" href="#/stock?tab=counts">Về kiểm kho</a>');
  var draft=countDraft(record),open=record.status==='open';
  return pageHead(record.code,record.note,'<button class="btn" data-act="countBack">Về kiểm kho</button>'+
    (open?'<button class="btn" data-act="countSave">Lưu số đếm</button><button class="btn primary" data-act="countBalance">Cân bằng kho</button>':''))+
    '<div class="toolbar row">'+countStatus(record)+
    '<button class="btn" data-act="countDiff" aria-pressed="'+draft.diff+'">Chỉ hiện mặt hàng lệch</button>'+
    (open?'<button class="btn" data-act="countRefresh">Làm mới tồn</button><button class="btn danger" data-act="countCancel">Huỷ phiếu kiểm</button>':'')+
    (record.inDocId?'<a class="btn" href="#/stock/docs?id='+record.inDocId+'">Phiếu nhập cân bằng</a>':'')+
    (record.outDocId?'<a class="btn" href="#/stock/docs?tab=out&id='+record.outDocId+'">Phiếu xuất cân bằng</a>':'')+'</div>'+
    '<div class="card">'+countTable(draft,open)+'</div>';
};
A['in:countValue']=function(el){
  var draft=currentCount(), line=draft?.lines.find(function(item){return item.pid===Number(el.dataset.id);});
  if(!line)return;
  var value=el.value===''?null:Number(el.value);
  if(el.validity.badInput||(value!==null&&(!Number.isSafeInteger(value)||value<0))){el.value=line.counted??'';return;}
  line.counted=value;
  if(draft===ui.count)draft.dirty=true;
  $('#count-delta-'+line.pid).innerHTML=differenceCell(line);
};
A.countNext=function(el){var inputs=Array.from(document.querySelectorAll('.count-input'));inputs[inputs.indexOf(el)+1]?.focus();};
A.countRefresh=function(){
  var draft=currentCount();
  if(!draft)return;
  var current=new Map(draft.lines.map(function(line){return [line.pid,line];}));
  var products=draft===ui.pendingCount?DB.products.filter(function(p){return p.active;}):
    draft.lines.map(function(line){return prod(line.pid);}).filter(Boolean);
  draft.lines=products.map(function(p){var prior=current.get(p.id);return prior?.sys===p.qty?prior:stockSnapshot(p);});
  if(draft===ui.count)draft.dirty=true;
  render();toast('Đã cập nhật tồn. Nhập lại số đếm ở mặt hàng có tồn thay đổi.');
};
A.countDiff=function(){if(ui.count){ui.count.diff=!ui.count.diff;render();}};
A.countBack=function(){
  if(!ui.count?.dirty)return go('/stock',{tab:'counts'});
  openDialog({title:'Bỏ các số chưa lưu?',ok:'Bỏ thay đổi',danger:true,onOk:function(){ui.count=null;go('/stock',{tab:'counts'});}});
};
A.countSave=function(){
  var record=byId(DB.counts,ui.count?.id);
  if(record?.status!=='open')return;
  record.lines=ui.count.lines.map(function(line){return {...line};});ui.count.dirty=false;save();render();toast('Đã lưu số đếm.');
};
A.countBalance=function(){
  var draft=ui.count, record=byId(DB.counts,draft?.id);
  if(record?.status!=='open')return;
  var counted=draft.lines.filter(function(line){return line.counted!==null;});
  if(!counted.length)return toast('Nhập số thực tế cho ít nhất một mặt hàng.',true);
  if(hasCountChanges(draft))return toast('Tồn đã thay đổi. Làm mới tồn và đếm lại mặt hàng thay đổi.',true);
  var plus=[],minus=[];
  counted.forEach(function(line){var delta=line.counted-line.sys;if(delta)(delta>0?plus:minus).push({pid:line.pid,qty:Math.abs(delta)});});
  openDialog({title:'Cân bằng kho '+record.code+'?',ok:'Cân bằng kho',desc:plus.length+' mặt hàng tăng, '+minus.length+' mặt hàng giảm. Dòng chưa đếm sẽ giữ nguyên.',onOk:function(){
    if(record.status!=='open'||hasCountChanges(draft)){toast('Tồn đã thay đổi. Vui lòng kiểm tra lại.',true);return;}
    var context={countId:record.id,src:'Kiểm kho '+record.code,note:'Cân bằng theo '+record.code};
    var entered=plus.length?createDoc({...context,kind:'in',reason:'Điều chỉnh tăng',lines:plus}):null;
    var removed=minus.length?createDoc({...context,kind:'out',reason:'Điều chỉnh giảm',lines:minus}):null;
    record.lines=draft.lines.map(function(line){return {...line};});
    Object.assign(record,{status:'balanced',inDocId:entered?.id||0,outDocId:removed?.id||0});
    draft.dirty=false;save();render();toast('Đã cân bằng kho.');
  }});
};
A.countCancel=function(){
  var record=byId(DB.counts,ui.count?.id);
  if(record?.status!=='open')return;
  openDialog({title:'Huỷ phiếu '+record.code+'?',ok:'Huỷ phiếu kiểm',danger:true,onOk:function(){
    record.status='cancelled';ui.count=null;save();render();toast('Đã huỷ phiếu kiểm.');
  }});
};

function receipt(o,given,size) {
  var shop=DB.shopInfo;
  var row=function(label,value){return '<div class="receipt-row"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';};
  return '<article class="receipt '+size+'">'+(o.status==='cancelled'?'<h3>Hoá đơn đã huỷ</h3>':'')+
    '<header><h2>'+esc(DB.shop)+'</h2><p>'+esc(shop.address)+'</p><p>'+esc(shop.phone)+'</p><h3>Phiếu bán hàng '+o.code+'</h3></header>'+
    '<p>'+fdt(o.ts)+'</p><p>Thu ngân: '+esc(o.by)+'</p>'+(o.customerName?'<p>Khách: '+esc(o.customerName)+(o.customerPhone?' | '+esc(fmtPhone(o.customerPhone)):'')+'</p>':'')+
    '<table><thead><tr><th>Sản phẩm</th><th>Thành tiền</th></tr></thead><tbody>'+o.lines.map(function(l){return '<tr><td>'+esc(l.name)+
      '<small>'+l.qty+' × '+vnd(l.price)+'</small></td><td>'+vnd(l.qty*l.price)+'</td></tr>';}).join('')+'</tbody></table>'+
    row('Tạm tính',vnd(o.sub))+row('Giảm giá',vnd(o.discount))+row('Tổng cộng',vnd(o.total))+row('Thanh toán',methodName(o.method))+
    (given!==null&&o.method==='cash'?row('Khách đưa',vnd(given))+row('Tiền thừa',vnd(given-o.total)):'')+'<footer>'+esc(shop.footer)+'</footer></article>';
}
function openPrint(id,given){
  if(!byId(DB.orders,id))return;
  ui.print={id:id,given:given,size:DB.shopInfo.size==='a5'?'a5':'k80'};
  renderPrint();
}
function renderPrint(){
  var p=ui.print;
  openDialog({title:'Xem trước phiếu in',wide:true,html:'<div class="row"><button class="btn '+(p.size==='a5'?'primary':'')+
    '" data-act="receiptSize" data-v="a5">A5</button><button class="btn '+(p.size==='k80'?'primary':'')+'" data-act="receiptSize" data-v="k80">K80</button></div>'+
    '<div class="receipt-screen">'+receipt(byId(DB.orders,p.id),p.given,p.size)+'</div>',
    buttons:[{label:'Đóng',run:function(){ui.print=null;}},{label:'In',primary:true,run:function(){
      $('#print-root').innerHTML=receipt(byId(DB.orders,p.id),p.given,p.size);
      document.body.dataset.printSize=p.size;window.print();return false;
    }}]});
}
A.receiptSize=function(el){ui.print.size=el.dataset.v;renderPrint();};
window.addEventListener('afterprint',function(){$('#print-root').replaceChildren();delete document.body.dataset.printSize;});
