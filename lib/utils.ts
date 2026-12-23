export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function toQuery(params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) query.set(key, String(value));
  });
  const result = query.toString();
  return result ? `?${result}` : "";
}

export function safeLocalPath(value: string | null | undefined) {
  if (!value?.startsWith("/")) return "";
  try {
    const url = new URL(value, "https://marketplace.local");
    if (url.origin !== "https://marketplace.local") return "";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return ""; }
}
