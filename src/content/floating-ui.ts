import { ADDON_ICON_SVG } from "../shared/icons";
import { DEFAULT_SETTINGS, type AppearanceSettings } from "../shared/settings";
import { formatShortcut } from "../shared/shortcut";
import { computeIconPosition, resolveIconX } from "./position";

export type FloatingState = "idle" | "loading";

export interface FloatingUICallbacks {
  onTranslateClick: () => void;
  onUndoClick: () => void;
}

const HOST_ID = "x-helper-translator-host";

const UNDO_ICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 7v6h6"/>
  <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>
</svg>
`;

const SHADOW_STYLES = `
:host {
  all: initial;
  position: fixed;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

.xlt-wrap {
  position: fixed;
  display: none;
  align-items: center;
  gap: 4px;
  pointer-events: auto;
  user-select: none;
  direction: ltr;
}

.xlt-wrap.on-left {
  direction: rtl;
}

.xlt-wrap.visible {
  display: inline-flex;
}

.xlt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  min-width: 0;
  min-height: 0;
  appearance: none;
  -webkit-appearance: none;
  font: inherit;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.12s ease, background-color 0.12s ease, color 0.12s ease, box-shadow 0.12s ease, opacity 0.12s ease;
}

.xlt-btn.xlt-translate {
  position: relative;
}

/* Larger click area than the visible icon */
.xlt-btn.xlt-translate::before {
  content: "";
  position: absolute;
  inset: -6px;
}

.xlt-btn.xlt-translate:hover:not(:disabled) {
  transform: scale(1.08);
}

.xlt-btn.style-dot {
  box-sizing: content-box;
  width: 8px;
  height: 8px;
  border: 1.5px solid var(--xlt-border);
  border-radius: 50%;
  background: var(--xlt-dot);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.32);
}

.xlt-btn.style-dot:hover:not(:disabled) {
  box-shadow: 0 1px 5px rgba(15, 23, 42, 0.48);
}

.xlt-btn.style-xt {
  width: 26px;
  height: 20px;
  border: 1px solid rgba(255, 255, 255, 0.65);
  border-radius: 7px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(199, 210, 254, 0.34));
  -webkit-backdrop-filter: blur(6px) saturate(170%);
  backdrop-filter: blur(6px) saturate(170%);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.22), 0 0 0 0.5px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #3730a3;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: -0.03em;
  text-shadow: 0 0 3px rgba(255, 255, 255, 0.9);
}

.xlt-btn.style-addon {
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: 5px;
  background: none;
  filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.3));
}

.xlt-btn.style-addon svg {
  display: block;
  width: 100%;
  height: 100%;
}

.xlt-btn.xlt-translate:active:not(:disabled) {
  transform: scale(1);
}

.xlt-btn.xlt-translate:disabled,
.xlt-btn.xlt-translate.loading {
  cursor: wait;
  animation: xlt-pulse 0.8s ease-in-out infinite;
}

.xlt-btn.xlt-undo {
  display: none;
  width: 18px;
  height: 18px;
  border: 1px solid rgba(15, 118, 110, 0.25);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.96);
  color: #0f766e;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.18);
}

.xlt-btn.xlt-undo.visible {
  display: inline-flex;
}

.xlt-btn.xlt-undo:hover:not(:disabled) {
  background: #0f766e;
  color: #ffffff;
  border-color: #0f766e;
  box-shadow: 0 2px 6px rgba(15, 118, 110, 0.28);
}

.xlt-tooltip {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: max-content;
  max-width: 260px;
  direction: ltr;
  padding: 6px 10px;
  border-radius: 7px;
  background: #991b1b;
  color: #fef2f2;
  font-size: 12px;
  line-height: 1.35;
  white-space: normal;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22);
  opacity: 0;
  pointer-events: none;
  transform: translateY(-2px);
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.xlt-wrap.on-left .xlt-tooltip {
  right: auto;
  left: 0;
}

.xlt-wrap.near-bottom .xlt-tooltip {
  top: auto;
  bottom: calc(100% + 6px);
}

.xlt-tooltip.visible {
  opacity: 1;
  transform: translateY(0);
}

/* Fingers need more room than a mouse pointer */
@media (pointer: coarse), (hover: none) {
  .xlt-wrap { gap: 14px; }
  .xlt-btn { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .xlt-btn.style-dot { width: 13px; height: 13px; border-width: 2px; }
  .xlt-btn.style-xt { width: 34px; height: 27px; border-radius: 9px; font-size: 15px; }
  .xlt-btn.style-addon { width: 28px; height: 28px; }
  .xlt-btn.xlt-translate::before { inset: -11px; }
  .xlt-btn.xlt-undo { width: 32px; height: 32px; border-radius: 9px; }
  .xlt-btn.xlt-undo svg { width: 18px; height: 18px; }
  .xlt-tooltip { font-size: 14px; }
}

@keyframes xlt-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.82); }
}
`;

function parseSvg(markup: string): Node {
  const doc = new DOMParser().parseFromString(markup.trim(), "image/svg+xml");
  return document.importNode(doc.documentElement, true);
}

export class FloatingTranslateUI {
  private host: HTMLDivElement | null = null;
  private wrap: HTMLDivElement | null = null;
  private translateBtn: HTMLButtonElement | null = null;
  private undoBtn: HTMLButtonElement | null = null;
  private tooltip: HTMLDivElement | null = null;

  private appearance: AppearanceSettings = DEFAULT_SETTINGS;
  private shortcut: string | null = DEFAULT_SETTINGS.shortcut;
  private targetEl: HTMLElement | null = null;
  private state: FloatingState = "idle";
  private errorTimer: number | null = null;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly callbacks: FloatingUICallbacks;

  private readonly boundReposition = () => this.scheduleReposition();

  constructor(callbacks: FloatingUICallbacks) {
    this.callbacks = callbacks;
  }

  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;

    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = SHADOW_STYLES;

    const wrap = document.createElement("div");
    wrap.className = "xlt-wrap";

    const tooltip = document.createElement("div");
    tooltip.className = "xlt-tooltip";
    tooltip.setAttribute("role", "status");

    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "xlt-btn xlt-undo";
    undoBtn.title = "Undo translation";
    undoBtn.setAttribute("aria-label", "Undo translation");
    undoBtn.append(parseSvg(UNDO_ICON_SVG));

    const translateBtn = document.createElement("button");
    translateBtn.type = "button";
    translateBtn.setAttribute("aria-label", "Translate text");

    // Prevent stealing focus from the active input/editor on mousedown
    const preventFocusSteal = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    translateBtn.addEventListener("mousedown", preventFocusSteal);
    undoBtn.addEventListener("mousedown", preventFocusSteal);

    translateBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.state === "loading") return;
      this.callbacks.onTranslateClick();
    });

    undoBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.state === "loading") return;
      this.callbacks.onUndoClick();
    });

    wrap.append(tooltip, undoBtn, translateBtn);
    shadow.append(style, wrap);

    const mountTarget = document.body ?? document.documentElement;
    mountTarget.appendChild(host);

    this.host = host;
    this.wrap = wrap;
    this.translateBtn = translateBtn;
    this.undoBtn = undoBtn;
    this.tooltip = tooltip;
    this.renderAppearance();
  }

  /** Applies the user's icon choice; pass null when the shortcut is off. */
  configure(appearance: AppearanceSettings, shortcut: string | null): void {
    this.appearance = appearance;
    this.shortcut = shortcut;
    this.renderAppearance();
    this.repositionNow();
  }

  private renderAppearance(): void {
    const btn = this.translateBtn;
    if (!btn) return;
    const { iconStyle, dotColor, dotBorderColor } = this.appearance;
    btn.className = `xlt-btn xlt-translate style-${iconStyle}`;
    btn.style.setProperty("--xlt-dot", dotColor);
    btn.style.setProperty("--xlt-border", dotBorderColor);
    if (iconStyle === "addon") btn.replaceChildren(parseSvg(ADDON_ICON_SVG));
    else btn.textContent = iconStyle === "xt" ? "xt" : "";
    this.setState(this.state);
  }

  private idleTitle(): string {
    return this.shortcut
      ? `Translate (${formatShortcut(this.shortcut)})`
      : "Translate";
  }

  showFor(el: HTMLElement, options?: { showUndo?: boolean }): void {
    this.ensureMounted();
    const changedTarget = this.targetEl !== el;
    this.targetEl = el;

    if (changedTarget) {
      this.attachTrackers(el);
    }

    this.setUndoVisible(Boolean(options?.showUndo));
    this.wrap?.classList.add("visible");
    this.repositionNow();
  }

  hide(): void {
    this.wrap?.classList.remove("visible");
    this.clearError();
    this.detachTrackers();
    this.targetEl = null;
  }

  setState(state: FloatingState): void {
    this.state = state;
    if (!this.translateBtn) return;
    if (state === "loading") {
      this.translateBtn.disabled = true;
      this.translateBtn.classList.add("loading");
      this.translateBtn.title = "Translating...";
    } else {
      this.translateBtn.disabled = false;
      this.translateBtn.classList.remove("loading");
      this.translateBtn.title = this.idleTitle();
    }
  }

  setUndoVisible(visible: boolean): void {
    if (!this.undoBtn) return;
    this.undoBtn.classList.toggle("visible", visible);
    if (this.targetEl) {
      this.scheduleReposition();
    }
  }

  showError(message: string): void {
    if (!this.tooltip) return;
    this.tooltip.textContent = message;
    this.tooltip.classList.add("visible");
    if (this.errorTimer !== null) {
      window.clearTimeout(this.errorTimer);
    }
    this.errorTimer = window.setTimeout(() => {
      this.clearError();
    }, 4000);
  }

  clearError(): void {
    if (this.errorTimer !== null) {
      window.clearTimeout(this.errorTimer);
      this.errorTimer = null;
    }
    this.tooltip?.classList.remove("visible");
  }

  private attachTrackers(el: HTMLElement): void {
    this.detachTrackers();
    window.addEventListener("scroll", this.boundReposition, true);
    window.addEventListener("resize", this.boundReposition, true);
    if (typeof ResizeObserver === "function") {
      this.resizeObserver = new ResizeObserver(() => this.scheduleReposition());
      this.resizeObserver.observe(el);
    }
  }

  private detachTrackers(): void {
    window.removeEventListener("scroll", this.boundReposition, true);
    window.removeEventListener("resize", this.boundReposition, true);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private scheduleReposition(): void {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.repositionNow();
    });
  }

  repositionNow(): void {
    if (!this.targetEl || !this.wrap) return;
    if (!this.targetEl.isConnected) {
      this.hide();
      return;
    }

    const rect = this.targetEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Hide if element is collapsed or completely off-screen
    if (
      rect.width < 12 ||
      rect.height < 12 ||
      rect.bottom < 0 ||
      rect.top > vh ||
      rect.right < 0 ||
      rect.left > vw
    ) {
      this.wrap.style.visibility = "hidden";
      return;
    }

    this.wrap.style.visibility = "visible";

    const isRtl =
      window.getComputedStyle(this.targetEl).direction === "rtl";
    const onLeft = resolveIconX(this.appearance.iconX, isRtl) === "left";
    this.wrap.classList.toggle("on-left", onLeft);

    const { left, top } = computeIconPosition({
      rect,
      size: {
        width: this.wrap.offsetWidth || 11,
        height: this.wrap.offsetHeight || 11,
      },
      viewport: { width: vw, height: vh },
      rtl: isRtl,
      appearance: this.appearance,
    });
    this.wrap.classList.toggle("near-bottom", top > vh - 90);
    this.wrap.style.left = `${left}px`;
    this.wrap.style.top = `${top}px`;
  }

  destroy(): void {
    this.hide();
    this.host?.remove();
    this.host = null;
    this.wrap = null;
    this.translateBtn = null;
    this.undoBtn = null;
    this.tooltip = null;
  }
}
