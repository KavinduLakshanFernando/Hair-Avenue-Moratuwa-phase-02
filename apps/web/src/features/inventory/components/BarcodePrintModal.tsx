import * as React from 'react';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { Button } from '@/components/ui/button';
import { Printer, X, Eye } from 'lucide-react';
import { Code128Label, LabelSize } from './Code128Label';
import { BARCODE_LABEL_PRINT_CSS } from './barcode-label-print.css';

export interface PrintableBarcodeItem {
  barcode: string;
  title?: string;
  subtitle?: string;
  price?: number | null;
  unitCode?: string;
  sku?: string;
  productName?: string;
}

export interface BarcodePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: PrintableBarcodeItem[];
  defaultSize?: LabelSize;
}

export const BarcodePrintModal: React.FC<BarcodePrintModalProps> = ({
  isOpen,
  onClose,
  items,
  defaultSize = '50x30',
}) => {
  const [size, setSize] = React.useState<LabelSize>(defaultSize);
  const [showTitle, setShowTitle] = React.useState(true);
  const [showPrice, setShowPrice] = React.useState(true);
  const [copiesPerItem, setCopiesPerItem] = React.useState<number>(1);
  const [printLayout, setPrintLayout] = React.useState<'roll' | 'sheet'>('roll');

  React.useEffect(() => {
    setSize(defaultSize);
  }, [defaultSize]);

  if (!isOpen || items.length === 0) return null;

  // Flatten items according to copies
  const expandedItems = items.flatMap((item) =>
    Array.from({ length: Math.max(1, copiesPerItem) }, () => item)
  );

  const handlePrint = () => {
    const container = document.getElementById('barcode-print-container');
    if (!container) {
      window.print();
      return;
    }

    const pageSizeCss = size === '40x25' ? '40mm 25mm' : '50mm 30mm';
    const labelWidth = size === '40x25' ? '40mm' : '50mm';
    const labelHeight = size === '40x25' ? '25mm' : '30mm';

    // Remove any previous print iframe
    const existingIframe = document.getElementById('barcode-print-iframe');
    if (existingIframe) {
      existingIframe.remove();
    }

    // Create dedicated hidden iframe to avoid modal overflow/fixed clipping in Chrome
    const iframe = document.createElement('iframe');
    iframe.id = 'barcode-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.top = '-10000px';
    iframe.style.left = '-10000px';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Print ${expandedItems.length} Barcode Labels</title>
          <style>
            @page {
              size: ${printLayout === 'roll' ? pageSizeCss : 'A4 portrait'};
              margin: ${printLayout === 'roll' ? '0mm' : '8mm'};
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            html, body {
              margin: 0;
              padding: 0;
              background: #fff;
              font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            ${
              printLayout === 'roll'
                ? `
              body {
                width: 100%;
              }
              .barcode-print-wrapper {
                display: block;
                width: 100%;
              }
              .barcode-print-item {
                width: ${labelWidth};
                height: ${labelHeight};
                max-width: ${labelWidth};
                max-height: ${labelHeight};
                page-break-after: always !important;
                break-after: page !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                display: block;
                padding: 0;
                overflow: hidden;
                margin: 0 auto;
                box-sizing: border-box;
              }
            `
                : `
              body {
                width: 100%;
              }
              .barcode-print-wrapper {
                display: grid;
                grid-template-columns: repeat(auto-fill, ${labelWidth});
                gap: 2mm;
                justify-content: start;
              }
              .barcode-print-item {
                width: ${labelWidth};
                height: ${labelHeight};
                max-width: ${labelWidth};
                max-height: ${labelHeight};
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                display: block;
                padding: 0;
                border: 1px dashed #cbd5e1;
                overflow: hidden;
                box-sizing: border-box;
              }
            `
            }
            .label-item,
            .ha-barcode-label {
              width: 100% !important;
              height: 100% !important;
              max-width: 100% !important;
              max-height: 100% !important;
              border: none !important;
            }
            ${BARCODE_LABEL_PRINT_CSS}
          </style>
        </head>
        <body>
          <div class="barcode-print-wrapper">
            ${container.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    // Allow iframe document and SVGs to settle, then print
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          iframe.remove();
        }
      }, 3000);
    }, 250);
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-xs">
        <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#F6EAF2] rounded-xl text-[#70204F]">
                <Printer className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Print Barcode Labels</h2>
                <p className="text-xs text-slate-500">
                  {items.length} unique barcode{items.length === 1 ? '' : 's'} (
                  {expandedItems.length} total label{expandedItems.length === 1 ? '' : 's'} to print)
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Configuration Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-100 bg-slate-50/30 text-xs text-slate-700">
            {/* Label Size Selection */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600">Label Size:</span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-white shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSize('50x30')}
                  className={`px-3 py-1 rounded-md font-medium text-xs transition-colors ${
                    size === '50x30'
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  50 × 30 mm
                </button>
                <button
                  type="button"
                  onClick={() => setSize('40x25')}
                  className={`px-3 py-1 rounded-md font-medium text-xs transition-colors ${
                    size === '40x25'
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  40 × 25 mm
                </button>
              </div>
            </div>

            {/* Copies */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600">Copies/Item:</span>
              <input
                type="number"
                min={1}
                max={50}
                value={copiesPerItem}
                onChange={(e) => setCopiesPerItem(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-16 rounded-md border border-slate-200 px-2 py-1 text-xs text-center font-bold bg-white"
              />
            </div>

            {/* Layout Mode */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600">Layout:</span>
              <select
                value={printLayout}
                onChange={(e) => setPrintLayout(e.target.value as any)}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs bg-white font-medium"
              >
                <option value="roll">Thermal Roll (1 per page)</option>
                <option value="sheet">Sheet Grid (Multi-label)</option>
              </select>
            </div>

            {/* Toggles */}
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTitle}
                  onChange={(e) => setShowTitle(e.target.checked)}
                  className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                />
                <span>Salon Title</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPrice}
                  onChange={(e) => setShowPrice(e.target.checked)}
                  className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                />
                <span>Selling Price</span>
              </label>
            </div>
          </div>

          {/* Live Preview Area */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-100/70">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-medium">
                <Eye className="h-3.5 w-3.5" />
                <span>Live Print Preview ({expandedItems.length} labels)</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Ensure printer margins are set to &quot;None&quot; in the browser print dialog.
              </span>
            </div>

            {/* Preview Box Container */}
            <div
              id="barcode-print-container"
              className={`p-4 bg-white rounded-xl shadow-xs border border-slate-200 flex flex-wrap gap-3 items-center justify-start ${
                printLayout === 'roll' ? 'print:block print:p-0' : 'print:grid print:gap-2'
              }`}
            >
              {expandedItems.map((item, idx) => (
                <div
                  key={`${item.barcode}-${idx}`}
                  className="barcode-print-item"
                  style={{
                    pageBreakAfter: printLayout === 'roll' ? 'always' : 'auto',
                    breakAfter: printLayout === 'roll' ? 'page' : 'auto',
                    pageBreakInside: 'avoid',
                    breakInside: 'avoid',
                  }}
                >
                  <Code128Label
                    barcode={item.barcode}
                    title={item.title || 'HAIR AVENUE'}
                    subtitle={item.subtitle || item.productName}
                    price={item.price}
                    size={size}
                    showTitle={showTitle}
                    showPrice={showPrice}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 bg-white">
            <div className="text-xs text-slate-500">
              Standard: <span className="font-mono font-medium">Code 128 Auto</span> &bull; Scannable via 1D/2D POS Scanners
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                onClick={handlePrint}
                className="bg-[#70204F] hover:bg-[#5a1a3f] text-white flex items-center gap-2 shadow-sm px-5"
              >
                <Printer className="h-4 w-4" />
                Print {expandedItems.length} Label{expandedItems.length === 1 ? '' : 's'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Fallback Scoped Print Style Sheet for Direct window.print() */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #barcode-print-container,
          #barcode-print-container * {
            visibility: visible !important;
          }
          body, html, #root, div[class*="fixed"], div[class*="overflow"] {
            position: static !important;
            overflow: visible !important;
            max-height: none !important;
            height: auto !important;
          }
          #barcode-print-container {
            position: static !important;
            left: auto !important;
            top: auto !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
            border: none !important;
            display: block !important;
          }
          .barcode-print-item {
            border: none !important;
            margin: 0 auto !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            page-break-after: always !important;
            break-after: page !important;
            display: block !important;
          }
          .label-item {
            border: none !important;
            margin: 0 auto !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          @page {
            size: ${size === '40x25' ? '40mm 25mm' : '50mm 30mm'};
            margin: 0mm;
          }
        }
      `}</style>
    </AppModalPortal>
  );
};
