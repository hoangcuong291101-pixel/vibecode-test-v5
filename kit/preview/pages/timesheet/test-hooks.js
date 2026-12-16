/* Điểm móc theo khu vực, thao tác và khoá dữ liệu của sketch. */
const kebabTestName = name => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const testAction = {
  'dash-csv': 'export-csv', 'ts-csv': 'export-csv', 'pay-csv': 'export-csv',
  'cal-week': 'week-step', 'cal-pick': 'week-day',
  'rem-go': 'open', 'rem-hide': 'hide', 'choose-shop': 'open-team'
};

function applyTestHooks(root, screen) {
  const matches = 'button, a[href], input, select, textarea, [data-err], [data-act], [data-change], [data-live], ' +
    'h1, h2, h3, tbody tr, .notice-row, .leave-row, .empty, .skel, .err-box, .kpi, [data-metric]';
  const counts = new Map();
  for (const element of root.querySelectorAll(matches)) {
    const { dataset: data, tagName } = element;
    if (element.type === 'hidden' || element.classList.contains('ov') || element.classList.contains('backdrop')) continue;
    const control = data.act || data.change || data.live;
    const scope = element.closest('.sidebar') ? 'sidebar' : screen;
    if (!data.test) {
      let name;
      if (data.err) name = data.err + '-error';
      else if (element.name) name = element.name;
      else if (control === 'cal-week') name = data.d === '-7' ? 'week-prev' : 'week-next';
      else if (control) name = testAction[control] || control;
      else if (element.type === 'submit') name = 'submit';
      else if (element.matches('.empty')) name = 'empty';
      else if (element.matches('.skel')) name = 'loading';
      else if (element.matches('.err-box')) name = 'error';
      else if (element.matches('.kpi, [data-metric]')) name = 'metric';
      else if (element.matches('h1, h2, h3')) name = 'title';
      else if (element.matches('a[href]')) name = 'link-' + (element.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home');
      else if (tagName === 'TR' || element.matches('.notice-row, .leave-row')) name = 'row';
      else name = tagName.toLowerCase();
      data.test = scope + '-' + kebabTestName(name);
    }
    if (!data.id) {
      const key = [data.key, data.emp, data.date, data.shift, data.month, data.tab, data.d, data.v, data.field].filter(Boolean).join(':');
      if (key) data.id = key;
      else if (element.name && ['checkbox', 'radio'].includes(element.type)) data.id = element.value;
      else {
        const row = element.closest('[data-record-id]');
        if (row) data.id = row.dataset.recordId;
      }
    }
    const selector = data.test + ':' + (data.id || '');
    const count = (counts.get(selector) || 0) + 1;
    counts.set(selector, count);
    if (count > 1) data.id = (data.id ? data.id + ':' : '') + count;
  }
}
