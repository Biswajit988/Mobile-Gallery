import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  fontSize?: number;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 42,
  width = 1.6,
  displayValue = true,
  fontSize = 11,
  className = '',
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !value) return;
    try {
      JsBarcode(el, value, {
        format: 'CODE128',
        width,
        height,
        displayValue,
        fontSize,
        margin: 4,
        background: '#ffffff',
        lineColor: '#000000',
        font: 'JetBrains Mono, monospace',
      });
    } catch {
      // Fallback if unsupported character
      try {
        JsBarcode(el, '00000000', {
          format: 'CODE128',
          width,
          height,
          displayValue: false,
          margin: 4,
        });
      } catch {
        // noop
      }
    }
  }, [value, height, width, displayValue, fontSize]);

  return <svg ref={svgRef} className={className} aria-label={`Barcode for ${value}`} />;
}
