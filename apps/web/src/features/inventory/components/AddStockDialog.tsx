import * as React from 'react';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { customAxiosInstance } from '@/lib/axios';
import {
  X,
  PackagePlus,
  Barcode,
  Printer,
  AlertTriangle,
  Loader2,
  Boxes,
  Tag,
  ShieldCheck,
  CheckCircle2,
  Edit2,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { padBarcodeSegment } from '../utils/barcode-display.util';
import type { ProductResponseDto } from '@/generated/api/model';
import { BarcodePrintModal, PrintableBarcodeItem } from './BarcodePrintModal';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import { usePermission } from '@/features/access-control/hooks/usePermission';

interface AddStockDialogProps {
  isOpen: boolean;
  onClose: () => void;
  product?: ProductResponseDto | null;
  onSuccess?: () => void;
  title?: string;
}

type InventoryType = 'RETAIL' | 'DAY_TO_DAY' | 'COLOR_LAB';

export const AddStockDialog: React.FC<AddStockDialogProps> = ({
  isOpen,
  onClose,
  product: initialProduct,
  onSuccess,
  title = 'Register Opening Stock & Mint Barcodes',
}) => {
  const [selectedProductId, setSelectedProductId] = React.useState<string>('');
  const [inventoryType, setInventoryType] = React.useState<InventoryType>('RETAIL');
  const [quantity, setQuantity] = React.useState<number>(100);
  const [unitCost, setUnitCost] = React.useState<string>('1800');
  const [batchCode, setBatchCode] = React.useState<string>('');
  const [expiryDate, setExpiryDate] = React.useState<string>('');
  const [branchId, setBranchId] = React.useState<string>('MAIN');
  const [openingDate, setOpeningDate] = React.useState<string>(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = React.useState<string>('Opening stock registration');

  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Authorize Selling Price Change modal state
  const [isPriceModalOpen, setIsPriceModalOpen] = React.useState<boolean>(false);
  const [newSellingPrice, setNewSellingPrice] = React.useState<string>('');
  const [priceChangeReason, setPriceChangeReason] = React.useState<string>('');
  const [isUpdatingPrice, setIsUpdatingPrice] = React.useState<boolean>(false);
  const [priceUpdateError, setPriceUpdateError] = React.useState<string | null>(null);
  const [priceUpdateSuccess, setPriceUpdateSuccess] = React.useState<string | null>(null);

  // Confirmation Result State
  const [confirmedResult, setConfirmedResult] = React.useState<{
    entryId?: string;
    entryNumber: string;
    quantity: number;
    inventoryType: string;
    units: Array<{ id: string; unitBarcode: string; unitCode: string }>;
  } | null>(null);

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState<boolean>(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);
  const [isPrinting, setIsPrinting] = React.useState<boolean>(false);

  const canManagePrices = usePermission('products.manage_prices');

  // Load products list for dropdown
  const { data: allProductsData, refetch: refetchProducts } = useProductsControllerFindAll({
    limit: 100,
    isActive: true,
  });
  const allProducts: ProductResponseDto[] = (allProductsData as any)?.items || [];

  const currentProduct =
    initialProduct || allProducts.find((p) => p.id === selectedProductId) || allProducts[0];

  React.useEffect(() => {
    if (initialProduct) {
      setSelectedProductId(initialProduct.id);
      setUnitCost(initialProduct.costPrice ? String(initialProduct.costPrice) : '1800');
      setNewSellingPrice(String(initialProduct.sellingPrice || 2500));
    } else if (allProducts.length > 0 && !selectedProductId) {
      setSelectedProductId(allProducts[0].id);
      setUnitCost(allProducts[0].costPrice ? String(allProducts[0].costPrice) : '1800');
      setNewSellingPrice(String(allProducts[0].sellingPrice || 2500));
    }
  }, [initialProduct, allProducts, selectedProductId]);

  // Auto-fetch minted barcodes if confirmedResult has 0 units
  React.useEffect(() => {
    if (confirmedResult && confirmedResult.units.length === 0) {
      let isMounted = true;
      const fetchUnits = async () => {
        try {
          let units: Array<{ id: string; unitBarcode: string; unitCode: string }> = [];
          if (confirmedResult.entryId) {
            const entryDetail = await customAxiosInstance<{
              units?: Array<{ id: string; unitBarcode: string; unitCode: string }>;
            }>({
              url: `/api/v1/opening-stock-entries/${confirmedResult.entryId}`,
              method: 'GET',
            }).catch(() => null);
            if (entryDetail?.units && entryDetail.units.length > 0) {
              units = entryDetail.units;
            }
          }
          if (units.length === 0 && currentProduct?.id) {
            const unitsRes = await customAxiosInstance<{
              items: Array<{ id: string; unitBarcode: string; unitCode: string }>;
            }>({
              url: `/api/v1/retail-units?productId=${currentProduct.id}&limit=500`,
              method: 'GET',
            }).catch(() => null);
            if (unitsRes?.items && unitsRes.items.length > 0) {
              units = unitsRes.items.slice(0, confirmedResult.quantity);
            }
          }
          if (isMounted && units.length > 0) {
            units.sort((a, b) => a.unitBarcode.localeCompare(b.unitBarcode));
            setConfirmedResult((prev) => (prev ? { ...prev, units } : null));
          }
        } catch (e) {
          console.error('Error fetching opening stock units:', e);
        }
      };
      fetchUnits();
      return () => {
        isMounted = false;
      };
    }
  }, [confirmedResult, currentProduct?.id]);

  if (!isOpen) return null;

  const ext = (currentProduct as any) || {};
  const catCode = padBarcodeSegment(ext.category?.categoryCode ?? 1, 4);
  const brandCode = padBarcodeSegment(ext.retailBrand?.brandCode ?? 1, 4);
  const prodCode = padBarcodeSegment(ext.retailProductCode ?? 1, 4);
  const prefix = `${catCode}-${brandCode}-${prodCode}`;

  const currentUnitCount = ext.serializedUnitCount ?? 0;
  const startSeq = currentUnitCount + 1;
  const endSeq = currentUnitCount + Math.max(1, quantity);
  const sampleStartBarcode = `${prefix}-${padBarcodeSegment(startSeq, 6)}`;
  const sampleEndBarcode = `${prefix}-${padBarcodeSegment(endSeq, 6)}`;

  const numQuantity = Math.max(0, quantity);
  const numCost = parseFloat(unitCost) || 0;
  const numPrice = currentProduct?.sellingPrice ? Number(currentProduct.sellingPrice) : 0;
  const totalCost = numQuantity * numCost;
  const estimatedRetailValue = numQuantity * numPrice;

  // Handle saving draft
  const handleSaveDraft = async () => {
    if (!currentProduct) {
      setErrorMessage('Please select a product first.');
      return;
    }
    if (!quantity || quantity <= 0) {
      setErrorMessage('Quantity must be a positive number greater than 0.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const formattedExpiry = expiryDate ? new Date(expiryDate).toISOString() : undefined;
      await customAxiosInstance({
        url: '/api/v1/opening-stock-entries',
        method: 'POST',
        data: {
          productId: currentProduct.id,
          inventoryType,
          quantity: Math.round(quantity),
          unitCost: numCost,
          batchCode: batchCode.trim() || undefined,
          expiryDate: formattedExpiry,
          branchId: branchId.trim() || 'MAIN',
          openingDate: openingDate ? new Date(openingDate).toISOString() : undefined,
          notes: notes.trim() || `Opening stock draft for ${inventoryType}`,
        },
      });

      alert(`Opening stock draft saved successfully for ${inventoryType}!`);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Failed to save opening stock draft.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Confirm & Register Stock
  const handleConfirmAndRegister = async () => {
    if (!currentProduct) {
      setErrorMessage('Please select a product first.');
      return;
    }
    if (!quantity || quantity <= 0) {
      setErrorMessage('Quantity must be a positive number greater than 0.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const formattedExpiry = expiryDate ? new Date(expiryDate).toISOString() : undefined;

      // 1. Create Opening Stock Draft
      const draft = await customAxiosInstance<{ id: string; entryNumber: string }>({
        url: '/api/v1/opening-stock-entries',
        method: 'POST',
        data: {
          productId: currentProduct.id,
          inventoryType,
          quantity: Math.round(quantity),
          unitCost: numCost,
          batchCode: batchCode.trim() || undefined,
          expiryDate: formattedExpiry,
          branchId: branchId.trim() || 'MAIN',
          openingDate: openingDate ? new Date(openingDate).toISOString() : undefined,
          notes: notes.trim() || `Opening stock confirmation for ${inventoryType}`,
        },
      });

      // 2. Confirm Entry (atomically mints physical units & updates balance)
      const confirmed = await customAxiosInstance<{
        id?: string;
        entryNumber: string;
        quantity: number;
        inventoryType: string;
        units?: Array<{ id: string; unitBarcode: string; unitCode: string }>;
      }>({
        url: `/api/v1/opening-stock-entries/${draft.id}/confirm`,
        method: 'POST',
        data: {
          reason: `Confirmed opening stock registration for ${inventoryType}`,
        },
      });

      let units = confirmed.units || [];
      if (units.length === 0) {
        // Fallback: fetch entry details to get minted units
        const entryDetail = await customAxiosInstance<{
          units?: Array<{ id: string; unitBarcode: string; unitCode: string }>;
        }>({
          url: `/api/v1/opening-stock-entries/${draft.id}`,
          method: 'GET',
        }).catch(() => null);

        if (entryDetail?.units && entryDetail.units.length > 0) {
          units = entryDetail.units;
        } else if (currentProduct?.id) {
          // Additional fallback: query units from retail-units by product
          const unitsRes = await customAxiosInstance<{
            items: Array<{ id: string; unitBarcode: string; unitCode: string }>;
          }>({
            url: `/api/v1/retail-units?productId=${currentProduct.id}&limit=500`,
            method: 'GET',
          }).catch(() => null);
          if (unitsRes?.items && unitsRes.items.length > 0) {
            units = unitsRes.items.slice(0, Math.round(quantity));
          }
        }
      }

      if (units.length > 0) {
        units.sort((a, b) => a.unitBarcode.localeCompare(b.unitBarcode));
      }

      setConfirmedResult({
        entryId: draft.id,
        entryNumber: confirmed.entryNumber || draft.entryNumber,
        quantity: confirmed.quantity || quantity,
        inventoryType,
        units,
      });

      onSuccess?.();
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Failed to confirm opening stock registration.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Authorized Selling Price Update
  const handleUpdateSellingPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProduct) return;
    const priceNum = parseFloat(newSellingPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setPriceUpdateError('Selling price must be a positive number.');
      return;
    }
    if (!priceChangeReason.trim() || priceChangeReason.trim().length < 5) {
      setPriceUpdateError('A reason of at least 5 characters is mandatory for price change.');
      return;
    }

    setIsUpdatingPrice(true);
    setPriceUpdateError(null);
    setPriceUpdateSuccess(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/products/${currentProduct.id}/price`,
        method: 'PATCH',
        data: {
          sellingPrice: priceNum,
          reason: priceChangeReason.trim(),
        },
      });

      setPriceUpdateSuccess(`Selling price updated to LKR ${priceNum.toFixed(2)} in Product Master.`);
      refetchProducts();
      setTimeout(() => {
        setIsPriceModalOpen(false);
        setPriceUpdateSuccess(null);
      }, 1200);
    } catch (err: any) {
      setPriceUpdateError(err.response?.data?.message || err.message || 'Failed to update selling price.');
    } finally {
      setIsUpdatingPrice(false);
    }
  };

  // Post-Confirmation Print Actions
  const handlePrintAll = async () => {
    let unitsToPrint = confirmedResult?.units || [];
    if (unitsToPrint.length === 0 && confirmedResult) {
      setIsPrinting(true);
      try {
        if (confirmedResult.entryId) {
          const entryDetail = await customAxiosInstance<{
            units?: Array<{ id: string; unitBarcode: string; unitCode: string }>;
          }>({
            url: `/api/v1/opening-stock-entries/${confirmedResult.entryId}`,
            method: 'GET',
          }).catch(() => null);
          if (entryDetail?.units && entryDetail.units.length > 0) {
            unitsToPrint = entryDetail.units;
          }
        }
        if (unitsToPrint.length === 0 && currentProduct?.id) {
          const unitsRes = await customAxiosInstance<{
            items: Array<{ id: string; unitBarcode: string; unitCode: string }>;
          }>({
            url: `/api/v1/retail-units?productId=${currentProduct.id}&limit=500`,
            method: 'GET',
          }).catch(() => null);
          if (unitsRes?.items && unitsRes.items.length > 0) {
            unitsToPrint = unitsRes.items.slice(0, confirmedResult.quantity);
          }
        }
        if (unitsToPrint.length > 0) {
          unitsToPrint.sort((a, b) => a.unitBarcode.localeCompare(b.unitBarcode));
          setConfirmedResult((prev) => (prev ? { ...prev, units: unitsToPrint } : null));
        }
      } finally {
        setIsPrinting(false);
      }
    } else if (unitsToPrint.length > 0) {
      unitsToPrint.sort((a, b) => a.unitBarcode.localeCompare(b.unitBarcode));
    }

    if (unitsToPrint.length === 0) {
      alert('No barcodes found to print. Please check Retail Units or try again.');
      return;
    }

    setPrintItems(
      unitsToPrint.map((u) => ({
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: (() => {
          const br = currentProduct?.retailBrand?.name || currentProduct?.brand;
          const name = currentProduct?.name || '';
          return br && br !== name ? `${br} · ${name}` : name;
        })(),
        price: currentProduct?.sellingPrice,
        unitCode: u.unitCode,
        sku: currentProduct?.sku,
        productName: currentProduct?.name,
      })),
    );
    setIsPrintModalOpen(true);
  };

  const handlePrintSingle = (barcode: string, unitCode: string) => {
    setPrintItems([
      {
        barcode,
        title: 'HAIR AVENUE',
        subtitle: (() => {
          const br = currentProduct.retailBrand?.name || currentProduct.brand;
          const name = currentProduct.name;
          return br && br !== name ? `${br} · ${name}` : name;
        })(),
        price: currentProduct.sellingPrice,
        unitCode,
        sku: currentProduct.sku,
        productName: currentProduct.name,
      },
    ]);
    setIsPrintModalOpen(true);
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-200">
        <div className="relative w-full max-w-4xl max-h-[92vh] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-[#FAF7F9]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#F6EAF2] rounded-2xl text-[#70204F]">
                <PackagePlus className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{title}</h2>
                <p className="text-xs text-slate-500">
                  Register physical stock allocation across Retail, Day to Day, or Color Lab with unique structured unit barcodes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Dialog Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* If Already Confirmed: Show Success & Barcode Actions Screen */}
            {confirmedResult ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-center">
                  <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-2xs">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="text-base font-bold">
                    Successfully Confirmed & Minted {confirmedResult.quantity} Physical Units!
                  </h3>
                  <p className="text-xs text-emerald-700 max-w-lg mx-auto">
                    Opening Stock Entry <strong>{confirmedResult.entryNumber}</strong> registered under allocation{' '}
                    <span className="font-bold underline">{confirmedResult.inventoryType}</span>. Continuous product sequence was preserved.
                  </p>
                </div>

                {/* Barcodes List */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Barcode className="h-4 w-4 text-[#70204F]" />
                      <span>Generated Unit Barcodes ({confirmedResult.units.length})</span>
                    </div>
                    <Button
                      onClick={handlePrintAll}
                      disabled={isPrinting}
                      className="bg-[#70204F] hover:bg-[#5a1a3f] text-white text-xs font-bold px-4 py-2 rounded-xl h-auto flex items-center gap-1.5 shadow-xs"
                    >
                      {isPrinting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                      <span>{isPrinting ? 'Preparing Labels...' : 'Print All Labels'}</span>
                    </Button>
                  </div>

                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-200/80 rounded-xl bg-white border border-slate-200 text-xs font-mono">
                    {confirmedResult.units.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 font-sans space-y-1">
                        <p className="font-semibold text-slate-600">
                          {isPrinting ? 'Loading generated barcodes...' : 'Barcodes ready to print.'}
                        </p>
                        <p className="text-xs text-slate-400">
                          Click <strong>Print All Labels</strong> to open the printable sticker sheet.
                        </p>
                      </div>
                    ) : (
                      confirmedResult.units.map((u, i) => (
                        <div key={u.id || i} className="p-3 flex items-center justify-between hover:bg-slate-50">
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400 text-[10px]">#{i + 1}</span>
                            <span className="font-bold text-slate-800">{u.unitBarcode}</span>
                            <span className="text-slate-400 text-[11px] font-sans">({confirmedResult.inventoryType})</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handlePrintSingle(u.unitBarcode, u.unitCode)}
                            className="h-7 px-2.5 text-xs text-slate-600 hover:text-slate-900"
                          >
                            <Printer className="h-3.5 w-3.5 mr-1" />
                            Print
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    onClick={() => {
                      setConfirmedResult(null);
                      onSuccess?.();
                      onClose();
                    }}
                    className="bg-[#70204F] hover:bg-[#5a1a3f] text-white px-6 py-2.5 rounded-xl text-xs font-bold h-auto shadow-sm"
                  >
                    Finish
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* SECTION A — Product Details */}
                <div className="p-4 rounded-2xl bg-[#FAF7F9] border border-slate-200/80 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="h-4 w-4 text-[#70204F]" />
                      <span>SECTION A — Product Details (Common Master)</span>
                    </div>

                    {/* Authorized Price Update Action */}
                    {canManagePrices && currentProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewSellingPrice(String(currentProduct.sellingPrice || 2500));
                          setPriceChangeReason('');
                          setPriceUpdateError(null);
                          setIsPriceModalOpen(true);
                        }}
                        className="text-xs font-bold text-[#70204F] hover:underline flex items-center gap-1"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Update Selling Price
                      </button>
                    )}
                  </div>

                  {/* Product Dropdown Selector if not preselected */}
                  {!initialProduct && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Select Product <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={selectedProductId}
                        onChange={(e) => {
                          setSelectedProductId(e.target.value);
                          const prod = allProducts.find((p) => p.id === e.target.value);
                          if (prod?.costPrice) setUnitCost(String(prod.costPrice));
                        }}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none"
                      >
                        {allProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.sku}) — Price: LKR {Number(p.sellingPrice).toFixed(2)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Read-Only Product Specification Grid */}
                  {currentProduct && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="p-2.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Product Name</span>
                        <div className="font-bold text-slate-900 mt-0.5 truncate">{currentProduct.name}</div>
                      </div>

                      <div className="p-2.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Category</span>
                        <div className="font-semibold text-slate-800 mt-0.5 truncate">
                          {currentProduct.category?.name} ({catCode})
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Brand & Code</span>
                        <div className="font-semibold text-slate-800 mt-0.5 truncate">
                          {currentProduct.retailBrand?.name || currentProduct.brand || 'Adidas'} ({brandCode})
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Product Code & SKU</span>
                        <div className="font-mono font-bold text-slate-800 mt-0.5 truncate">
                          Code: {prodCode} &bull; {currentProduct.sku}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Auto-Loaded Product Master Selling Price (Read-Only) */}
                  <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase">Current Retail Selling Price</span>
                      <div className="text-base font-black text-slate-900">
                        LKR {numPrice.toFixed(2)}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                      Auto-loaded from Product Master
                    </span>
                  </div>
                </div>

                {/* SECTION B — Physical Stock Registration */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-4">
                  <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Boxes className="h-4 w-4 text-[#70204F]" />
                    <span>SECTION B — Physical Stock Registration</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* Inventory Allocation Type */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Inventory Allocation <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={inventoryType}
                        onChange={(e) => setInventoryType(e.target.value as InventoryType)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                      >
                        <option value="RETAIL">Retail (Customer Sales)</option>
                        <option value="DAY_TO_DAY">Day to Day (Salon Floor Use)</option>
                        <option value="COLOR_LAB">Color Lab (Technical Mixing)</option>
                      </select>
                    </div>

                    {/* Physical Quantity */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Physical Quantity <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={quantity}
                        onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 0)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                      />
                    </div>

                    {/* Actual Unit Cost Price */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Actual Unit Cost (LKR) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={unitCost}
                        onChange={(e) => setUnitCost(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    {/* Location / Branch */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Stock Location *</label>
                      <input
                        type="text"
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                        placeholder="MAIN"
                      />
                    </div>

                    {/* Opening Date */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Opening Date *</label>
                      <input
                        type="date"
                        value={openingDate}
                        onChange={(e) => setOpeningDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                      />
                    </div>

                    {/* Batch Number */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Batch / Lot (Optional)</label>
                      <input
                        type="text"
                        value={batchCode}
                        onChange={(e) => setBatchCode(e.target.value)}
                        placeholder="e.g. BCH-2026-001"
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                      />
                    </div>

                    {/* Expiry Date */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Expiry Date (Optional)</label>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Registration Notes</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Initial audited opening stock for salon opening"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                    />
                  </div>
                </div>

                {/* SECTION C — Stock & Barcode Summary */}
                <div className="p-4 rounded-2xl bg-[#F6EAF2]/40 border border-[#70204F]/20 space-y-3.5">
                  <div className="text-xs font-bold text-[#70204F] uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#70204F]" />
                    <span>SECTION C — Stock Valuation & Barcode Sequence Summary</span>
                  </div>

                  {/* 4 Financial & Unit Metrics Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Physical Quantity</span>
                      <div className="text-xl font-black text-slate-900 mt-0.5">{numQuantity} units</div>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Total Acquisition Cost</span>
                      <div className="text-base font-bold text-slate-900 mt-0.5 font-mono">
                        LKR {totalCost.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Unit Selling Price</span>
                      <div className="text-base font-bold text-slate-900 mt-0.5 font-mono">
                        LKR {numPrice.toFixed(2)}
                      </div>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[10px] font-bold text-purple-600 uppercase">Est. Retail Value</span>
                      <div className="text-base font-bold text-purple-800 mt-0.5 font-mono">
                        LKR {estimatedRetailValue.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                      </div>
                      <span className="text-[9px] text-slate-400 block mt-0.5">Informational only</span>
                    </div>
                  </div>

                  {/* Barcode Pattern Preview Banner */}
                  <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs font-mono space-y-1">
                    <div className="flex items-center justify-between font-sans text-[11px] font-bold text-slate-700">
                      <span>Continuous Sequence Preview: {numQuantity} barcodes will be minted</span>
                      <span className="text-[#70204F]">Format: Code 128</span>
                    </div>
                    <div className="text-slate-900 font-bold tracking-wide">
                      {sampleStartBarcode} &rarr; {sampleEndBarcode}
                    </div>
                  </div>

                  {/* Verification Status Notice */}
                  <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                    <span>
                      Opening stock units are marked <strong>Available</strong> (verified) when
                      confirmed. Quick receive units may still require barcode verification before
                      POS sale.
                    </span>
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="rounded-xl px-5 text-xs font-semibold h-10 border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </Button>

                  <div className="flex items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={handleSaveDraft}
                      className="border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl px-5 text-xs font-semibold h-10 transition-colors"
                    >
                      Save Draft
                    </Button>

                    <Button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmAndRegister}
                      className="bg-[#70204F] hover:bg-[#5a1a3f] text-white rounded-xl px-6 text-xs font-bold h-10 shadow-sm transition-all"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                          Registering...
                        </>
                      ) : (
                        'Confirm & Register Stock'
                      )}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Authorize Selling Price Change Modal */}
      {isPriceModalOpen && (
        <AppModalPortal isOpen={isPriceModalOpen}>
          <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 w-full max-w-md space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Edit2 className="h-4 w-4 text-[#70204F]" />
                  <span>Update Official Selling Price</span>
                </div>
                <button
                  onClick={() => setIsPriceModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {priceUpdateError && (
                <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
                  {priceUpdateError}
                </div>
              )}

              {priceUpdateSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs border border-emerald-200 font-semibold flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>{priceUpdateSuccess}</span>
                </div>
              )}

              <form onSubmit={handleUpdateSellingPrice} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Product</label>
                  <input
                    type="text"
                    disabled
                    value={currentProduct?.name || ''}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">New Retail Selling Price (LKR) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newSellingPrice}
                    onChange={(e) => setNewSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mandatory Reason / Justification *
                  </label>
                  <textarea
                    rows={2}
                    value={priceChangeReason}
                    onChange={(e) => setPriceChangeReason(e.target.value)}
                    placeholder="e.g. Authorized supplier price adjustment for Q2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                  />
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-500">
                  Price changes modify Product Master and are audited. Historical sales and unit barcodes remain untouched.
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsPriceModalOpen(false)}
                    className="rounded-xl text-xs h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isUpdatingPrice}
                    className="bg-[#70204F] hover:bg-[#5a1a3f] text-white rounded-xl text-xs font-bold h-9 shadow-sm"
                  >
                    {isUpdatingPrice ? 'Updating...' : 'Authorize Price Update'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </AppModalPortal>
      )}

      {/* Barcode Print Modal */}
      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
      />
    </AppModalPortal>
  );
};
