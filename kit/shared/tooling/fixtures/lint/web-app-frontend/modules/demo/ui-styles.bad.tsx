export function BadStyles() {
  return (
    <div
      data-theme="dark"
      style={{ color: 'red' }}
      className="bg-red-500 bg-[#123456] dark:bg-surface text-muted duration-200"
    >
      <style>{`.x { color: #ffffff; transition: all 200ms; }`}</style>
    </div>
  );
}
