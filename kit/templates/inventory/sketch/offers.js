/* Khuyến mại theo hoá đơn và điểm tích luỹ theo khách hàng. */
function promotionProblem(p,subtotal) {
  var day=isoDay(TODAY0);
  if(!p?.active||(p.from&&p.from>day)||(p.to&&p.to<day))return 'Khuyến mại hiện không áp dụng.';
  if(subtotal<p.min)return 'Khuyến mại áp dụng từ '+vnd(p.min)+'.';
  return '';
}
function pointsFor(total) {
  return DB.loyalty.enabled&&DB.loyalty.per>0?Math.floor(total/DB.loyalty.per):0;
}
function promotionOptions(cart,subtotal) {
  var available=DB.promotions.filter(function(offer){return !promotionProblem(offer,subtotal)||offer.id===cart.promo;});
  if(!available.length)return '';
  return '<div class="row promotion-picker"><label for="cart-promo">Khuyến mại</label><span class="sp"></span>'+
    '<select class="input sm" id="cart-promo" data-ch="cartPromo"><option value="">Không áp dụng</option>'+
    available.map(function(offer){return '<option value="'+offer.id+'" '+(offer.id===cart.promo?'selected':'')+'>'+esc(offer.name)+'</option>';}).join('')+'</select></div>';
}
A.cartPromo=function(el){
  var cart=cartInit();
  cart.promo=Number(el.value)||0;
  if(cart.promo)cart.discVal='';
  render();
};
V['/promotions']=function(){
  var rows=DB.promotions.slice().reverse().map(function(offer){
    var amount=offer.type==='percent'?offer.value+'%':vnd(offer.value);
    return '<tr><td><button class="link-btn" data-act="editPromotion" data-id="'+offer.id+'">'+esc(offer.name)+'</button></td><td>'+amount+'</td>'+
      '<td class="num">'+vnd(offer.min)+'</td><td>'+esc(offer.from?fd(parseIso(offer.from)):'')+
      (offer.to?' → '+fd(parseIso(offer.to)):'')+'</td><td>'+
      (promotionProblem(offer,Infinity)?badge('Ngừng áp dụng'):badge('Đang áp dụng','success'))+'</td></tr>';
  }).join('');
  return pageHead('Khuyến mại và tích điểm','', '<button class="btn primary" data-act="editPromotion">'+ico('plus')+'Thêm khuyến mại</button>')+
    '<div class="report-grid"><section class="card"><div class="card-h"><h3>Khuyến mại theo hoá đơn</h3></div>'+
    (rows?'<div class="tbl-wrap"><table><thead><tr><th>Tên</th><th>Mức giảm</th><th class="num">Tối thiểu</th><th>Thời gian</th><th>Trạng thái</th></tr></thead><tbody>'+
      rows+'</tbody></table></div>':emptyBox({t:'Chưa có khuyến mại.'},'tags'))+'</section>'+
    '<form class="card card-b" data-submit="loyaltySave"><h3>Tích điểm khách hàng</h3>'+
    field('loyalty-per','Số tiền để tích 1 điểm','<input class="input" id="loyalty-per" inputmode="numeric" data-money value="'+money(DB.loyalty.per)+'">')+
    '<label class="row"><input type="checkbox" id="loyalty-enabled" '+(DB.loyalty.enabled?'checked':'')+'>Tích điểm khi chọn khách hàng</label>'+
    '<p class="muted">Điểm tính trên tiền khách cần trả. Hoá đơn huỷ sẽ được trừ điểm đã tích.</p>'+
    '<button class="btn primary">Lưu tích điểm</button></form></div>';
};
A.loyaltySave=function(){
  clearErrs();
  var per=parseMoney($('#loyalty-per').value);
  if(!Number.isSafeInteger(per)||per<1){setErr('loyalty-per','Hãy nhập số tiền lớn hơn 0.');return;}
  DB.loyalty={enabled:$('#loyalty-enabled').checked,per:per};save();render();toast('Đã lưu cách tích điểm.');
};
A.editPromotion=function(el){
  var offer=byId(DB.promotions,el.dataset.id)||{id:0,name:'',type:'percent',value:10,min:0,from:'',to:'',active:true};
  openForm({key:'promotion',title:offer.id?'Sửa khuyến mại':'Thêm khuyến mại',
    body:field('promo-name','Tên khuyến mại','<input class="input" id="promo-name" maxlength="100" value="'+esc(offer.name)+'">')+
      field('promo-type','Cách giảm','<select class="input" id="promo-type"><option value="percent">Phần trăm</option><option value="fixed" '+(offer.type==='fixed'?'selected':'')+'>Số tiền cố định</option></select>')+
      field('promo-value','Mức giảm','<input class="input" id="promo-value" inputmode="numeric" data-money value="'+money(offer.value)+'">')+
      field('promo-min','Giá trị hoá đơn tối thiểu','<input class="input" id="promo-min" inputmode="numeric" data-money value="'+money(offer.min)+'">')+
      '<div class="fgrid">'+field('promo-from','Từ ngày','<input class="input" id="promo-from" type="date" value="'+offer.from+'">')+
      field('promo-to','Đến ngày','<input class="input" id="promo-to" type="date" value="'+offer.to+'">')+'</div>'+
      '<label class="row"><input type="checkbox" id="promo-active" '+(offer.active?'checked':'')+'>Bật khuyến mại</label>',
    foot:'<button class="btn" data-act="closeSheet">Huỷ</button><button class="btn primary" data-act="promotionSave" data-id="'+offer.id+'">Lưu khuyến mại</button>'});
};
A.promotionSave=function(el){
  clearErrs();
  var name=$('#promo-name').value.trim(), type=$('#promo-type').value,
    value=parseMoney($('#promo-value').value), min=parseMoney($('#promo-min').value)||0,from=$('#promo-from').value,to=$('#promo-to').value;
  if(!name){setErr('promo-name','Hãy nhập tên khuyến mại.');return;}
  if(!Number.isSafeInteger(value)||value<1||(type==='percent'&&value>100)){
    setErr('promo-value',type==='percent'?'Nhập từ 1 đến 100%.':'Nhập số tiền lớn hơn 0.');return;
  }
  if(!Number.isSafeInteger(min)){setErr('promo-min','Số tiền quá lớn.');return;}
  if(from&&to&&from>to){setErr('promo-to','Ngày kết thúc phải từ ngày bắt đầu trở đi.');return;}
  var payload={name:name,type:type,value:value,min:min,from:from,to:to,active:$('#promo-active').checked};
  var existing=byId(DB.promotions,el.dataset.id);
  if(existing)Object.assign(existing,payload);
  else DB.promotions.push({id:Math.max(0,...DB.promotions.map(function(item){return item.id;}))+1,...payload});
  save();closeForm();render();toast('Đã lưu khuyến mại.');
};
