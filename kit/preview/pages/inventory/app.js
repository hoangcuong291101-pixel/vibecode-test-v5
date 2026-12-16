/* Khởi động và gắn sự kiện toàn cục. */
function dispatch(prefix, k, el, e) { var f = A[prefix + ':' + k] || A[k]; if (f) f(el, e); }
document.addEventListener('click', function (e) {
  if (ui.menu && !e.target.closest('.menu')) { ui.menu = null; renderMenu(); }
  var t = e.target.closest('[data-act]');
  if (t && A[t.dataset.act]) A[t.dataset.act](t, e);
});
document.addEventListener('input', function (e) {
  var t = e.target;
  if (t.hasAttribute && t.hasAttribute('data-money')) { var d = t.value.replace(/\D/g, ''); t.value = d ? fmtN(+d) : ''; }
  if (t.dataset && t.dataset.in) dispatch('in', t.dataset.in, t, e);
});
document.addEventListener('change', function (e) { var t = e.target; if (t.dataset && t.dataset.ch) dispatch('ch', t.dataset.ch, t, e); });
document.addEventListener('submit', function (e) { var f = e.target; if (f.dataset && f.dataset.submit) { e.preventDefault(); A[f.dataset.submit](f, e); } });
document.addEventListener('keydown', function (e) {
  var t = e.target;
  if (e.key === 'Enter' && t.dataset && t.dataset.enter) { e.preventDefault(); A[t.dataset.enter](t, e); return; }
  if (e.key === 'Escape') {
    if (ui.dlg) A.dlgCancel(); else if (ui.menu) { ui.menu = null; renderMenu(); } else if (ui.form || routeSheet()) closeSheet(); else if (ui.sbOpen) A.closeDrawer();
  }
});
window.addEventListener('hashchange', function () {
  var next=route(), draft=ui.count;
  if(draft?.dirty&&(next.path!=='/stock/counts/edit'||Number(next.q.id)!==draft.id)){
    history.replaceState(null,'',mkHash('/stock/counts/edit',{id:draft.id}));
    openDialog({title:'Bỏ các số chưa lưu?',ok:'Bỏ thay đổi',danger:true,onOk:function(){
      ui.count=null;go(next.path,next.q);
    }});
    return;
  }
  render();
});
window.addEventListener('beforeunload',function(event){
  if(!ui.count?.dirty)return;
  event.preventDefault();event.returnValue='';
});
window.addEventListener('DOMContentLoaded', function () {
  load(); applyMode();
  if (!location.hash) location.replace(SK.signedIn ? '#/' : '#/sign-in');
  render();
});
