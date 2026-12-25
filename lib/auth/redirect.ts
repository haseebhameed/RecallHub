export function safeInternalPath(value: string | null, fallback = "/hub"): string {
  if (!value || !value.startsWith("/")) {
    return fallback;
  }

  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || decoded.includes("\\") || /[\u0000-\u001f\u007f]/u.test(decoded)) {
      return fallback;
    }

    const url = new URL(value, "https://recallhub.invalid");
    return url.origin === "https://recallhub.invalid" ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch {
    return fallback;
  }
}
