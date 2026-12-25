export function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function setMessage(
  el: HTMLElement,
  text: string,
  kind: "ok" | "error" | "busy" = "ok"
): void {
  el.textContent = text;
  el.dataset.kind = kind;
}

let toastTimer: number | null = null;

export function toast(text: string): void {
  const el = byId("toast");
  el.textContent = text;
  el.classList.add("visible");
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("visible"), 1800);
}

export async function copyText(text: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Couldn't copy. Select the text and copy it yourself.");
  }
}

export function radios(name: string): HTMLInputElement[] {
  return Array.from(
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)
  );
}
