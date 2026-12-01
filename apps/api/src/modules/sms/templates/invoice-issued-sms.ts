export function buildInvoiceIssuedSmsMessage(input: {
  invoiceNumber: string;
  totalAmount: string;
  paymentStatus: string;
  customerName?: string | null;
  eBillUrl?: string | null;
}): string {
  const total = Number(input.totalAmount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const greeting = input.customerName?.trim() ? `Hi ${input.customerName.trim()}, ` : '';
  const payNote =
    input.paymentStatus === 'PAID'
      ? ' Paid in full.'
      : input.paymentStatus === 'PARTIALLY_PAID'
        ? ' Partially paid.'
        : '';
  const billLink = input.eBillUrl ? ` View & download your e-bill: ${input.eBillUrl}` : '';

  return (
    `${greeting}Hair Avenue: Invoice ${input.invoiceNumber} issued. ` +
    `Total LKR ${total}.${payNote}${billLink} Thank you for visiting.`
  );
}