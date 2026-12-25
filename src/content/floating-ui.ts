export type FloatingState = "idle" | "loading";

export interface FloatingUICallbacks {
  onTranslateClick: () => void;
  onUndoClick: () => void;
}

const HOST_ID = "x-live-translator-host";

const UNDO_ICON_SVG = `
<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

.xlt-wrap.rtl {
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
  box-sizing: content-box;
  width: 8px;
  height: 8px;
  border: 1.5px solid #ffffff;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.32);
}

.xlt-btn.xlt-translate::before {
  content: "";
  position: absolute;
  inset: -6px;
}

.xlt-btn.xlt-translate:hover:not(:disabled) {
  background: #dc2626;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.4);
  transform: scale(1.08);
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
  max-width: 260px;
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

.xlt-tooltip.rtl {
  right: auto;
  left: 0;
}

.xlt-tooltip.visible {
  opacity: 1;
  transform: translateY(0);
}

@keyframes xlt-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.82); }
}
`;

export class FloatingTranslateUI {
  private host: HTMLDivElement | null = null;
  private wrap: HTMLDivElement | null = null;
  private translateBtn: HTMLButtonElement | null = null;
  private undoBtn: HTMLButtonElement | null = null;
  private tooltip: HTMLDivElement | null = null;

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
    undoBtn.innerHTML = UNDO_ICON_SVG;

    const translateBtn = document.createElement("button");
    translateBtn.type = "button";
    translateBtn.className = "xlt-btn xlt-translate";
    translateBtn.title = "Translate (Alt+T)";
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
      this.translateBtn.title = "Translate (Alt+T)";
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
    this.wrap.classList.toggle("rtl", isRtl);
    this.tooltip?.classList.toggle("rtl", isRtl);

    const wrapWidth = this.wrap.offsetWidth || 11;
    const wrapHeight = this.wrap.offsetHeight || 11;
    const padX = 4;
    const padY = 4;

    // Pin to the top-end corner of the field, following the input direction.
    let top = rect.top + padY;
    let left = isRtl
      ? rect.left + padX
      : rect.right - wrapWidth - padX;

    // Clamp inside viewport
    left = Math.max(4, Math.min(left, vw - wrapWidth - 4));
    top = Math.max(4, Math.min(top, vh - wrapHeight - 4));

    this.wrap.style.left = `${Math.round(left)}px`;
    this.wrap.style.top = `${Math.round(top)}px`;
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
