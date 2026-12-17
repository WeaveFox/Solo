export function getWeaveFoxApiKey(): string {
  if (typeof window !== 'undefined') throw new Error('WeaveFox cloud services must be called from the server');

  const runtime = globalThis as typeof globalThis & { process?: { env?: { WEAVEFOX_API_KEY?: string } } };
  const key = runtime.process?.env?.WEAVEFOX_API_KEY?.trim();
  if (!key) throw new Error('WeaveFox cloud services require WEAVEFOX_API_KEY');
  return key;
}
