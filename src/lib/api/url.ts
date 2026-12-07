/**
 * Drops trailing slashes so a base URL never yields `//api`. A loop, not
 * `/\/+$/`: that pattern is quadratic on an all-slash string, and the intent is
 * clearer spelled out.
 */
export function stripTrailingSlashes(url: string): string {
  let out = url;
  while (out.endsWith('/')) out = out.slice(0, -1);
  return out;
}
