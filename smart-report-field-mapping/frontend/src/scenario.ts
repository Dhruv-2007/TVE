export interface ReportFigure {
  key: string;
  label: string;
  unit: string;
  value: string;
}

export interface ReportAdjustment {
  id: string;
  value: string;
}

export function reportFigures(html: string): ReportFigure[] {
  const page = new DOMParser().parseFromString(html, "text/html");
  const figures = new Map<string, ReportFigure>();
  for (const cell of Array.from(page.querySelectorAll<HTMLElement>("#scenario-inputs > span[data-figure-id]"))) {
    const { figureId: key, figureLabel: label, figureValue: value, figureUnit: unit } = cell.dataset;
    if (key && label && value !== undefined && !figures.has(key))
      figures.set(key, { key, label, value, unit: unit ?? "" });
  }
  return Array.from(figures.values());
}

// Decimal strings go to Java unchanged. Floating point is only used to position the slider.
export function validAdjustment(value: string, baseline: string): boolean {
  if (!/^-?(?:0|[1-9]\d{0,14})(?:\.\d{1,12})?$/.test(value)) return false;
  function canonical(text: string) {
    const [whole, fraction = ""] = text.split(".");
    const digits = fraction.replace(/0+$/, "");
    if (!digits) return whole === "-0" ? "0" : whole;
    return whole + "." + digits;
  }
  return canonical(value) !== canonical(baseline);
}

export function sliderBounds(baseline: string, value: string) {
  const start = Number(baseline);
  const span = Math.abs(start) || 100;
  const current = Number.isFinite(Number(value)) ? Number(value) : start;
  const limit = 999999999999999;
  return {
    min: Math.max(-limit, Math.min(start - span, current)),
    max: Math.min(limit, Math.max(start + span, current)),
  };
}

export function sliderPrecision(baseline: string) {
  return Math.min(12, Math.max(0, (baseline.split(".")[1] || "").length));
}
