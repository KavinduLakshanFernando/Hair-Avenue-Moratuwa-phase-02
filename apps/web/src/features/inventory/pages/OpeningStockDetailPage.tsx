import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import { BarcodePrintModal, PrintableBarcodeItem } from '../components/BarcodePrintModal';

type EntryDetail = {
  id: string;
  entryNumber: string;
  status: string;
  quantity: number;
  unitCost?: number | null;
  batchCode?: string | null;
  openingDate: string;
  branchId: string;
  notes?: string | null;
  unitCount?: number;
  movementId?: string | null;
  product?: { sku: string; name: string; sellingPrice: number };
  units?: Array<{ id: string; unitCode: string; unitBarcode?: string; unitSequence?: number; lifecycle: string }>;
};

export const OpeningStockDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [entry, setEntry] = React.useState<EntryDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  React.useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const res = await customAxiosInstance<EntryDetail>({
          url: `/api/v1/opening-stock-entries/${id}`,
          method: 'GET',
        });
        setEntry(res);
      } catch (e: any) {
        setError(e.response?.data?.message ?? e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handlePrintAll = () => {
    if (!entry?.units || entry.units.length === 0) return;
    setPrintItems(
      entry.units.map((u) => ({
        barcode: u.unitBarcode || u.unitCode,
        title: 'HAIR AVENUE',
        subtitle: entry.product?.name,
        price: entry.product?.sellingPrice,
        unitCode: u.unitCode,
        sku: entry.product?.sku,
        productName: entry.product?.name,
      }))
    );
    setIsPrintModalOpen(true);
  };

  const handlePrintSingle = (u: { unitCode: string; unitBarcode?: string }) => {
    setPrintItems([
      {
        barcode: u.unitBarcode || u.unitCode,
        title: 'HAIR AVENUE',
        subtitle: entry?.product?.name,
        price: entry?.product?.sellingPrice,
        unitCode: u.unitCode,
        sku: entry?.product?.sku,
        productName: entry?.product?.name,
      },
    ]);
    setIsPrintModalOpen(true);
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !entry) {
    return (
      <Card className="m-6 p-6 text-destructive">{error ?? 'Entry not found'}</Card>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Link
          to="/inventory/opening-stock"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">{entry.entryNumber}</h1>
          <p className="text-sm text-muted-foreground">{entry.product?.name}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {entry.units && entry.units.length > 0 && (
            <Button
              onClick={handlePrintAll}
              className="bg-[#70204F] hover:bg-[#5a1a3f] text-white flex items-center gap-1.5 text-xs shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print All Barcodes ({entry.units.length})
            </Button>
          )}
          <Badge>{entry.status}</Badge>
        </div>
      </div>

      <Card className="grid gap-3 p-4 text-sm md:grid-cols-2">
        <div>SKU: {entry.product?.sku}</div>
        <div>Quantity: {entry.quantity}</div>
        <div>Units generated: {entry.unitCount ?? entry.units?.length ?? 0}</div>
        <div>Movement: {entry.movementId ?? '—'}</div>
        <div>
          Unit cost:{' '}
          {entry.unitCost != null ? `Rs ${Number(entry.unitCost).toLocaleString()}` : '—'}
        </div>
        <div>Branch: {entry.branchId}</div>
        <div>Batch: {entry.batchCode ?? '—'}</div>
        <div>Opening date: {entry.openingDate}</div>
        {entry.notes && <div className="md:col-span-2">Notes: {entry.notes}</div>}
      </Card>

      {entry.units && entry.units.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <div className="flex items-center justify-between border-b p-4">
            <h2 className="text-sm font-medium">Serialized units ({entry.units.length})</h2>
            <Button size="sm" variant="outline" onClick={handlePrintAll} className="text-xs flex items-center gap-1.5">
              <Printer className="h-3.5 w-3.5" />
              Print Labels
            </Button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30 text-left text-xs uppercase text-muted-foreground">
                <th className="p-3">Barcode</th>
                <th className="p-3">Unit code</th>
                <th className="p-3">Lifecycle</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entry.units.map((u) => (
                <tr key={u.id} className="border-b font-mono text-xs">
                  <td className="p-3 font-bold text-slate-800">{u.unitBarcode || u.unitCode}</td>
                  <td className="p-3 text-slate-500">{u.unitCode}</td>
                  <td className="p-3">{u.lifecycle}</td>
                  <td className="p-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handlePrintSingle(u)}
                      className="h-7 px-2 text-xs"
                      title="Print Barcode"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Barcode Print Modal */}
      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
      />
    </div>
  );
};
