import type { SessionInfo } from "@/types/account/Auth";

export async function login(
  identity: string,
  password: string,
): Promise<SessionInfo> {
  const payload = { identity, password };
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = data?.error ?? "Gagal masuk.";
    throw new Error(message);
  }

  return res.json();
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
}

export async function refreshSession(): Promise<SessionInfo | null> {
  const res = await fetch("/api/auth/refresh", { method: "POST" });
  if (!res.ok) return null;
  return res.json();
}
