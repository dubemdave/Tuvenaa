"use client";

export async function adminRequest<T>(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
      ? payload.error : "The action could not be completed. Try again.";
    throw new Error(message);
  }
  return payload as T;
}

export function adminPost<T>(url: string, data: unknown) {
  return adminRequest<T>(url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  });
}
