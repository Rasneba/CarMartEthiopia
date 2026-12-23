export function normalizeEmail(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

export function isValidEmail(value: string) {
  return value.length >= 5 && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function normalizeEthiopianPhone(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > 30) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("00251")) digits = digits.slice(2);
  let local = "";
  if (digits.startsWith("251") && digits.length === 12) local = digits.slice(3);
  else if (digits.startsWith("0") && digits.length === 10) local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  if (!/^[79]\d{8}$/.test(local)) return null;
  return `+251${local}`;
}

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function passwordError(password: unknown) {
  const value = String(password ?? "");
  if (value.length < 8 || value.length > 128) return "Password must contain 8-128 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return "Password must include at least one letter and one number.";
  return "";
}

export function cleanText(value: unknown, maximum = 500) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, maximum);
}

export function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "NC";
}

export function isValidUuidLike(value: string) {
  return /^[a-zA-Z0-9-]{2,70}$/.test(value);
}
