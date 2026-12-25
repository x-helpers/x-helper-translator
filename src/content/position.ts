import type { AppearanceSettings } from "../shared/settings";

export interface PositionInput {
  rect: { left: number; top: number; right: number; bottom: number };
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  rtl: boolean;
  appearance: Pick<AppearanceSettings, "iconPlacement" | "iconX" | "iconY">;
}

const INSIDE_PADDING = 4;
const OUTSIDE_GAP = 6;
const VIEWPORT_MARGIN = 4;

export function resolveIconX(
  iconX: AppearanceSettings["iconX"],
  rtl: boolean
): "left" | "center" | "right" {
  if (iconX === "auto") return rtl ? "left" : "right";
  return iconX;
}

export function computeIconPosition(input: PositionInput): {
  left: number;
  top: number;
} {
  const { rect, size, viewport, rtl, appearance } = input;
  const outside = appearance.iconPlacement === "outside";
  const x = resolveIconX(appearance.iconX, rtl);
  const y = appearance.iconY;
  // Outside + middle sits beside the field; outside + top/bottom sits above or
  // below it, lined up with the field's edges.
  const beside = outside && y === "middle";
  const padX = outside ? 0 : INSIDE_PADDING;

  let left: number;
  if (x === "center") {
    left = (rect.left + rect.right - size.width) / 2;
  } else if (x === "left") {
    left = beside ? rect.left - size.width - OUTSIDE_GAP : rect.left + padX;
  } else {
    left = beside
      ? rect.right + OUTSIDE_GAP
      : rect.right - size.width - padX;
  }

  let top: number;
  if (y === "middle") {
    top = (rect.top + rect.bottom - size.height) / 2;
  } else if (y === "top") {
    top = outside
      ? rect.top - size.height - OUTSIDE_GAP
      : rect.top + INSIDE_PADDING;
  } else {
    top = outside
      ? rect.bottom + OUTSIDE_GAP
      : rect.bottom - size.height - INSIDE_PADDING;
  }

  const clamp = (value: number, max: number) =>
    Math.round(Math.max(VIEWPORT_MARGIN, Math.min(value, max)));
  return {
    left: clamp(left, viewport.width - size.width - VIEWPORT_MARGIN),
    top: clamp(top, viewport.height - size.height - VIEWPORT_MARGIN),
  };
}
