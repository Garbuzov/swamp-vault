export const CLIPBOARD_CLEAR_MS = 30_000;

/**
 * Copies a secret and wipes the clipboard afterwards, but only when it still holds
 * exactly what we put there — never clobber something the user copied in between.
 */
export async function copySecret(value: string, clearAfterMs = CLIPBOARD_CLEAR_MS): Promise<void> {
  await navigator.clipboard.writeText(value);

  if (clearAfterMs <= 0) return;

  setTimeout(() => {
    void navigator.clipboard
      .readText()
      .then((current) => {
        return current === value ? navigator.clipboard.writeText('') : undefined;
      })
      .catch(() => {});
  }, clearAfterMs);
}
