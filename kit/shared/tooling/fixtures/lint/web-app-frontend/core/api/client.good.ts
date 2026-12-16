// Good: core/api/ is allowed to call fetch.
export async function apiRequest(url: string) {
  return fetch(url);
}
