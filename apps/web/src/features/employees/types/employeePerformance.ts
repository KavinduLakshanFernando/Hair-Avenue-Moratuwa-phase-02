export type PaymentMethodMix = {
  cashPercent: number;
  cardPercent: number;
  bankTransferPercent: number;
};

export type CustomerTypeMix = {
  appointmentPercent: number;
  walkInPercent: number;
};

export type PerformanceAttendance = {
  status: 'NOT_TRACKED';
  checkIn?: string | null;
  checkOut?: string | null;
};

export type DailyEmployeePerformanceResponse = {
  date: string;
  rangeStart: string;
  rangeEnd: string;
  summary: {
    invoiceCount: number;
    invoiceLineCount: number;
    invoiceSalesTotal: string;
    advanceCount: number;
    advanceTotal: string;
    advancesModuleAvailable: boolean;
    attendanceModuleAvailable: boolean;
  };
  employees: EmployeePerformanceRow[];
};

export type EmployeePerformanceRow = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  displayName?: string | null;
  designationName?: string | null;
  invoiceLineCount: number;
  invoiceCount: number;
  invoiceSalesTotal: string;
  paymentMix: PaymentMethodMix;
  customerTypeMix: CustomerTypeMix;
  attendance: PerformanceAttendance;
  advanceCount: number;
  advanceTotal: string;
};

export type EmployeePerformanceDetailResponse = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  displayName?: string | null;
  mode: 'DAY' | 'MONTH';
  periodLabel: string;
  rangeStart: string;
  rangeEnd: string;
  summary: {
    invoiceSalesTotal: string;
    invoiceCount: number;
    invoiceLineCount: number;
    advanceTotal: string;
    advanceCount: number;
    advancesModuleAvailable: boolean;
    attendanceModuleAvailable: boolean;
    attendanceSummary: PerformanceAttendance;
  };
  days: EmployeePerformanceDayRow[];
};

export type EmployeePerformanceDayRow = {
  date: string;
  invoiceLineCount: number;
  invoiceCount: number;
  invoiceSalesTotal: string;
  paymentMix: PaymentMethodMix;
  customerTypeMix: CustomerTypeMix;
  attendance: PerformanceAttendance;
  advanceCount: number;
  advanceTotal: string;
};