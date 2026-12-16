// Today in Vietnam as yyyy-mm-dd (Intl stays inside core/).
const vnDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function todayVn(): string {
  return vnDayFormatter.format(new Date());
}
