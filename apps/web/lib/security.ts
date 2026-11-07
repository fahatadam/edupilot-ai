export function sameOrigin(request: Request) {
  const expected = process.env.SITE_URL ?? new URL(request.url).origin;
  return request.headers.get('origin') === new URL(expected).origin;
}
export function safeNext(value: string | null, fallback = '/dashboard') {
  // URL parsers remove ASCII controls; reject them before checking the resolved origin.
  if (
    !value ||
    !value.startsWith('/') ||
    [...value].some(
      (character) =>
        character === '\\' || character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127,
    )
  )
    return fallback;
  const origin = 'https://edupilot.invalid';
  try {
    const destination = new URL(value, origin);
    return destination.origin === origin
      ? destination.pathname + destination.search + destination.hash
      : fallback;
  } catch {
    return fallback;
  }
}
