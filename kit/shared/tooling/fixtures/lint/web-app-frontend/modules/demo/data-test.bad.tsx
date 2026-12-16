import { Button, Toggle } from '../../core/components/ui/button';

export function BadDataTest() {
  return (
    <div>
      <button type="button">Native</button>
      <a href="/x">Link</a>
      <input aria-label="Input" />
      <select aria-label="Select"><option value="1">1</option></select>
      <textarea aria-label="Area" />
      <div role="button" tabIndex={0} onKeyDown={() => undefined} onClick={() => undefined}>Role</div>
      <Button>Kit Button</Button>
      <Toggle aria-label="Toggle">T</Toggle>
    </div>
  );
}
