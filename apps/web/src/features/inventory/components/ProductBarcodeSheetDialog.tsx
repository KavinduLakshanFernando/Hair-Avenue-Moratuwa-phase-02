import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { X, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Code128Label } from './Code128Label';
import { customAxiosInstance } from '@/lib/axios';
import { formatProductUnitBarcodePrefix } from '../utils/barcode-display.util';
import type { ProductResponseDto } from '@/generated/api/model';

type BrandRow = { id: string; brandCode: number; name: string };
type CategoryRow = { id: string; categoryCode?: number; name: string };

interface ProductBarcodeSheetDialogProps {
  product: ProductResponseDto | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ProductBarcodeSheetDialog: React.FC<ProductBarcodeSheetDialogProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const [brands, setBrands] = React.useState<BrandRow[]>([]);
  const [categories, setCategories] = React.useState<CategoryRow[]>([]);
  const [skuBarcode, setSkuBarcode] = React.useState<string>('');
  const [loadingBarcode, setLoadingBarcode] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen || !product) return;
    setSkuBarcode(product.barcode ?? '');
    (async () => {
      const [b, c] = await Promise.all([
        customAxiosInstance<BrandRow[]>({ url: '/api/v1/retail-brands', method: 'GET' }),
        customAxiosInstance<CategoryRow[]>({ url: '/api/v1/product-categories', method: 'GET' }),
      ]);
      setBrands(b);
      setCategories(c);
    })();
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const category = categories.find((x) => x.id === product.category?.id);
  const ext = product as ProductResponseDto & { brandId?: string | null; retailProductCode?: number | null };
  const brand = brands.find((x) => x.id === ext.brandId);
  const categoryCode = category?.categoryCode ?? 0;
  const brandCode = brand?.brandCode ?? 0;
  const productCode = ext.retailProductCode ?? 0;

  const unitPrefix =
    categoryCode && brandCode && productCode
      ? formatProductUnitBarcodePrefix(categoryCode, brandCode, productCode)
      : 'Confirm category, brand, and product codes';

  const generateSkuBarcode = async () => {
    setLoadingBarcode(true);
    try {
      const res = await customAxiosInstance<{ barcode: string }>({
        url: `/api/v1/products/${product.id}/generate-barcode`,
        method: 'POST',
      });
      setSkuBarcode(res.barcode);
    } finally {
      setLoadingBarcode(false);
    }
  };

  const printLabels = () => window.print();

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/50 p-4 print:relative print:inset-auto print:bg-white">
        <div className="w-full max-w-lg rounded-xl bg-white shadow-xl print:shadow-none">
          <div className="flex items-center justify-between border-b px-4 py-3 print:hidden">
            <div>
              <h2 className="text-base font-semibold">Barcode</h2>
              <p className="text-xs text-muted-foreground">{product.sku} · {product.name}</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-muted">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 p-4 text-sm">
            <section>
              <p className="text-xs font-semibold uppercase text-slate-500">
                Unit barcode pattern
              </p>
              <p className="mt-1 font-mono text-base">{unitPrefix}</p>
              <p className="mt-1 text-xs text-slate-600">
                The final segment is assigned when you post Opening Stock or Quick Receive. Print labels from the Units page.
              </p>
              <div className="mt-2 flex flex-wrap gap-2 print:hidden">
                <Button size="sm" variant="outline" onClick={() => navigate(`/inventory/opening-stock?productId=${product.id}`)}>
                  Opening Stock
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate(`/inventory/units?productId=${product.id}`)}>
                  View units
                </Button>
              </div>
            </section>

            <section className="border-t pt-3">
              <p className="text-xs font-semibold uppercase text-slate-500">SKU shelf barcode</p>
              {!skuBarcode ? (
                <Button
                  size="sm"
                  className="mt-2 print:hidden"
                  disabled={loadingBarcode}
                  onClick={generateSkuBarcode}
                >
                  Generate barcode
                </Button>
              ) : (
                <div className="mt-3 flex flex-col items-center gap-2" id="printable-sku-label">
                  <Code128Label
                    barcode={skuBarcode}
                    subtitle={product.name}
                    price={product.sellingPrice}
                    size="50x30"
                  />
                </div>
              )}
            </section>
          </div>

          <div className="flex justify-end gap-2 border-t px-4 py-3 print:hidden">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {skuBarcode && (
              <Button onClick={printLabels}>
                <Printer className="mr-2 h-4 w-4" />
                Print label
              </Button>
            )}
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};