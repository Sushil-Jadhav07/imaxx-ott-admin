/** Hands a fetched Blob to the browser as a file download. */
export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
