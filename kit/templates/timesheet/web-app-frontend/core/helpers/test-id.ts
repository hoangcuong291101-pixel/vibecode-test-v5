// data-test names follow the sketch hooks (sketch/test-hooks.js): '<screen>-<name in kebab-case>'.
export const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
export const testId = (scope: string, name: string): string => scope + '-' + kebab(name);
