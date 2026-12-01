import * as React from 'react';
import JsBarcode from 'jsbarcode';
import { BARCODE_LABEL_PRINT_CSS } from './barcode-label-print.css';

export type LabelSize = '40x25' | '50x30';

export interface Code128LabelProps {
  barcode: string;
  title?: string;
  subtitle?: string;
  price?: number | string | null;
  size?: LabelSize;
  showTitle?: boolean;
  showPrice?: boolean;
  className?: string;
}

let barcodeLabelStylesInjected = false;

function ensureBarcodeLabelStyles() {
  if (barcodeLabelStylesInjected || typeof document === 'undefined') return;
  const id = 'ha-barcode-label-print-styles';
  if (document.getElementById(id)) {
    barcodeLabelStylesInjected = true;
    return;
  }
  const style = document.createElement('style');
  style.id = id;
  style.textContent = BARCODE_LABEL_PRINT_CSS;
  document.head.appendChild(style);
  barcodeLabelStylesInjected = true;
}

export const Code128Label: React.FC<Code128LabelProps> = ({
  barcode,
  title = 'HAIR AVENUE',
  subtitle,
  price,
  size = '50x30',
  showTitle = true,
  showPrice = true,
  className = '',
}) => {
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  React.useEffect(() => {
    ensureBarcodeLabelStyles();
  }, []);

  React.useEffect(() => {
    if (!svgRef.current || !barcode) return;
    try {
      JsBarcode(svgRef.current, barcode, {
        format: 'CODE128',
        displayValue: false,
        margin: 0,
        height: size === '40x25' ? 20 : 26,
        width: size === '40x25' ? 0.95 : 1.05,
      });
    } catch {
      // invalid payload
    }
  }, [barcode, size]);

  const priceValue =
    price != null && price !== '' && !Number.isNaN(Number(price))
      ? Number(price)
      : null;

  const sizeClass = size === '40x25' ? 'ha-barcode-label--40x25' : 'ha-barcode-label--50x30';

  return (
    <div className={`ha-barcode-label ${sizeClass} label-item ${className}`.trim()}>
      {showTitle ? <div className="ha-barcode-label__title">{title}</div> : null}

      {subtitle ? <div className="ha-barcode-label__subtitle">{subtitle}</div> : null}

      {showPrice && priceValue != null ? (
        <div className="ha-barcode-label__price">
          Rs.{' '}
          {priceValue.toLocaleString('en-LK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </div>
      ) : null}

      <div className="ha-barcode-label__barcode-wrap">
        <svg ref={svgRef} />
      </div>

      <div className="ha-barcode-label__code" title={barcode}>
        {barcode}
      </div>
    </div>
  );
};