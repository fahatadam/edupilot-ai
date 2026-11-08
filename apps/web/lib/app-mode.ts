/** Public build-time setting. Service access requires an explicit connected build. */
export function frontendPreview() {
  return process.env.NEXT_PUBLIC_APP_MODE !== 'connected';
}
