// Good: UI primitive in core/components/ui/ spreads props.
export function Button(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { size?: string }) {
  return <button {...props} />;
}
export function Toggle(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} />;
}
