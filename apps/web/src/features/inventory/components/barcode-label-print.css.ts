/** Print-safe label styles (no Tailwind). Used on screen + in barcode print iframe. */
export const BARCODE_LABEL_PRINT_CSS = `
.ha-barcode-label {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 0.4mm;
  overflow: hidden;
  padding: 1mm 1.2mm 0.8mm;
  background: #fff;
  color: #0f172a;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.ha-barcode-label--50x30 {
  width: 50mm;
  height: 30mm;
  max-width: 50mm;
  max-height: 30mm;
  min-height: 30mm;
}
.ha-barcode-label--40x25 {
  width: 40mm;
  height: 25mm;
  max-width: 40mm;
  max-height: 25mm;
  min-height: 25mm;
}
.ha-barcode-label__title {
  font-size: 5.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-align: center;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex-shrink: 0;
}
.ha-barcode-label__subtitle {
  font-size: 4.8px;
  font-weight: 600;
  line-height: 1.15;
  text-align: center;
  color: #334155;
  max-height: 2.35em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  word-break: break-word;
  flex-shrink: 0;
}
.ha-barcode-label__price {
  font-size: 5.5px;
  font-weight: 700;
  text-align: center;
  color: #0f172a;
  flex-shrink: 0;
  line-height: 1.1;
}
.ha-barcode-label__barcode-wrap {
  flex: 1 1 auto;
  min-height: 0;
  max-height: 12mm;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  overflow: hidden;
}
.ha-barcode-label--40x25 .ha-barcode-label__barcode-wrap {
  max-height: 9mm;
}
.ha-barcode-label__barcode-wrap svg {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
}
.ha-barcode-label__code {
  font-size: 4.8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-align: center;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
  flex-shrink: 0;
}
`;