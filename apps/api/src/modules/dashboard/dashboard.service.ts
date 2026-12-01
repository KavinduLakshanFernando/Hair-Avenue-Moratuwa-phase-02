import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

export interface DashboardSummaryDto {
  totalCustomers: number;
  todaysAppointmentsCount: number;
  totalServicesCount: number;
  revenue: {
    totalRevenue: string; // e.g. "562000.00"
    timeframe: string;
    points: { label: string; amount: number }[];
  };
  todaysAppointments: {
    id: string;
    appointmentNumber: string;
    time: string;
    customer: string;
    initials: string;
    service: string;
    staff: string;
    status: string;
    statusVariant: 'confirmed' | 'in_progress' | 'pending';
  }[];
}

export interface GlobalSearchResultDto {
  customers: {
    id: string;
    customerCode: string;
    fullName: string;
    mobileNumber: string;
  }[];
  appointments: {
    id: string;
    appointmentNumber: string;
    customerName: string;
    appointmentDate: string;
    status: string;
  }[];
  services: {
    id: string;
    serviceCode: string;
    name: string;
    price: string;
    sectionName?: string;
  }[];
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Calculates local date boundary for Asia/Colombo (UTC+05:30)
   */
  private getLocalBusinessDateRange(timeframe: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH'): { start: Date; end: Date } {
    // Current UTC time shifted by Colombo offset (+5.5 hours = 330 minutes)
    const now = new Date();
    const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const colomboNow = new Date(now.getTime() + COLOMBO_OFFSET_MS);

    const year = colomboNow.getUTCFullYear();
    const month = colomboNow.getUTCMonth();
    const date = colomboNow.getUTCDate();

    let startColombo: Date;
    let endColombo: Date;

    if (timeframe === 'TODAY') {
      startColombo = new Date(Date.UTC(year, month, date, 0, 0, 0, 0));
      endColombo = new Date(Date.UTC(year, month, date, 23, 59, 59, 999));
    } else if (timeframe === 'THIS_WEEK') {
      const dayOfWeek = colomboNow.getUTCDay(); // 0 is Sunday, 1 is Monday
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const mondayDate = date + diffToMonday;

      startColombo = new Date(Date.UTC(year, month, mondayDate, 0, 0, 0, 0));
      endColombo = new Date(Date.UTC(year, month, mondayDate + 6, 23, 59, 59, 999));
    } else {
      // THIS_MONTH
      startColombo = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
      const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      endColombo = new Date(Date.UTC(year, month, lastDayOfMonth, 23, 59, 59, 999));
    }

    // Convert back from Colombo timestamp representation to actual UTC Date instances
    return {
      start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
      end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
    };
  }

  async getSummary(timeframe: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' = 'THIS_MONTH'): Promise<DashboardSummaryDto> {
    const { start: dateStart, end: dateEnd } = this.getLocalBusinessDateRange(timeframe);
    const { start: todayStart, end: todayEnd } = this.getLocalBusinessDateRange('TODAY');

    // Run independent metric queries in parallel for high-throughput concurrency
    const [totalCustomers, totalServicesCount, todaysAppointmentsRaw, confirmedPayments] = await Promise.all([
      // 1. Authoritative active customer count
      this.prisma.customer.count({
        where: { isActive: true },
      }),

      // 2. Authoritative active services count
      this.prisma.service.count({
        where: { isActive: true },
      }),

      // 3. Today's appointments (booked, confirmed, in_progress, completed)
      this.prisma.appointment.findMany({
        where: {
          startTime: {
            gte: todayStart,
            lte: todayEnd,
          },
          status: {
            notIn: ['CANCELLED', 'NO_SHOW'],
          },
        },
        include: {
          customer: {
            select: { id: true, fullName: true, customerCode: true },
          },
          services: {
            include: {
              service: { select: { id: true, name: true, serviceCode: true } },
              performer: { select: { id: true, fullName: true, displayName: true } },
            },
          },
        },
        orderBy: { startTime: 'asc' },
      }),

      // 4. Revenue calculation using CONFIRMED Payments within the timeframe
      this.prisma.payment.findMany({
        where: {
          status: 'CONFIRMED',
          createdAt: {
            gte: dateStart,
            lte: dateEnd,
          },
        },
        select: {
          amount: true,
          createdAt: true,
        },
      }),
    ]);

    const todaysAppointmentsCount = todaysAppointmentsRaw.length;

    const todaysAppointments = todaysAppointmentsRaw.slice(0, 10).map((apt) => {
      const aptTime = new Date(apt.startTime).toLocaleTimeString('en-US', {
        timeZone: 'Asia/Colombo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      const firstSrv = apt.services[0];
      const serviceName = firstSrv?.service?.name || 'Salon Service';
      const staffName = firstSrv?.performer?.displayName || firstSrv?.performer?.fullName || 'Stylist';

      const initials = (apt.customer?.fullName || 'Customer')
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

      let statusVariant: 'confirmed' | 'in_progress' | 'pending' = 'pending';
      if (apt.status === 'COMPLETED' || apt.status === 'CONFIRMED') {
        statusVariant = 'confirmed';
      } else if (apt.status === 'IN_SERVICE' || apt.status === 'CHECKED_IN') {
        statusVariant = 'in_progress';
      }

      return {
        id: apt.id,
        appointmentNumber: apt.appointmentNumber,
        time: aptTime,
        customer: apt.customer?.fullName || 'Unknown Customer',
        initials,
        service: serviceName,
        staff: staffName,
        status: apt.status.replace(/_/g, ' '),
        statusVariant,
      };
    });

    let totalRevenueDecimal = 0;
    for (const p of confirmedPayments) {
      totalRevenueDecimal += Number(p.amount);
    }

    // Points for the curve chart
    const points: { label: string; amount: number }[] = [];
    if (timeframe === 'TODAY') {
      // 4 quarters of the day
      points.push({ label: 'Morning', amount: 0 });
      points.push({ label: 'Afternoon', amount: 0 });
      points.push({ label: 'Evening', amount: 0 });
      points.push({ label: 'Night', amount: 0 });
      for (const p of confirmedPayments) {
        const hour = new Date(p.createdAt.getTime() + 5.5 * 3600 * 1000).getUTCHours();
        if (hour < 12) points[0].amount += Number(p.amount);
        else if (hour < 16) points[1].amount += Number(p.amount);
        else if (hour < 20) points[2].amount += Number(p.amount);
        else points[3].amount += Number(p.amount);
      }
    } else if (timeframe === 'THIS_WEEK') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      days.forEach((d) => points.push({ label: d, amount: 0 }));
      for (const p of confirmedPayments) {
        const dayIdx = (new Date(p.createdAt.getTime() + 5.5 * 3600 * 1000).getUTCDay() + 6) % 7;
        points[dayIdx].amount += Number(p.amount);
      }
    } else {
      // THIS_MONTH: 4 weeks
      points.push({ label: 'Week 1', amount: 0 });
      points.push({ label: 'Week 2', amount: 0 });
      points.push({ label: 'Week 3', amount: 0 });
      points.push({ label: 'Week 4', amount: 0 });
      for (const p of confirmedPayments) {
        const d = new Date(p.createdAt.getTime() + 5.5 * 3600 * 1000).getUTCDate();
        if (d <= 7) points[0].amount += Number(p.amount);
        else if (d <= 14) points[1].amount += Number(p.amount);
        else if (d <= 21) points[2].amount += Number(p.amount);
        else points[3].amount += Number(p.amount);
      }
    }

    return {
      totalCustomers,
      todaysAppointmentsCount,
      totalServicesCount,
      revenue: {
        totalRevenue: totalRevenueDecimal.toFixed(2),
        timeframe,
        points,
      },
      todaysAppointments,
    };
  }

  async globalSearch(term: string): Promise<GlobalSearchResultDto> {
    const q = term.trim();
    if (!q || q.length < 2) {
      return { customers: [], appointments: [], services: [] };
    }

    const [customers, appointments, services] = await Promise.all([
      // 1. Customers
      this.prisma.customer.findMany({
        where: {
          OR: [
            { customerCode: { contains: q, mode: 'insensitive' } },
            { fullName: { contains: q, mode: 'insensitive' } },
            { mobileNumber: { contains: q } },
            { normalizedMobileNumber: { contains: q } },
          ],
        },
        take: 5,
        select: {
          id: true,
          customerCode: true,
          fullName: true,
          mobileNumber: true,
        },
      }),

      // 2. Appointments
      this.prisma.appointment.findMany({
        where: {
          OR: [
            { appointmentNumber: { contains: q, mode: 'insensitive' } },
            { customer: { fullName: { contains: q, mode: 'insensitive' } } },
          ],
        },
        take: 5,
        include: {
          customer: true,
        },
        orderBy: { startTime: 'desc' },
      }),

      // 3. Services
      this.prisma.service.findMany({
        where: {
          isActive: true,
          OR: [
            { serviceCode: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 5,
        include: {
          section: true,
        },
      }),
    ]);

    return {
      customers: customers.map((c) => ({
        id: c.id,
        customerCode: c.customerCode,
        fullName: c.fullName,
        mobileNumber: c.mobileNumber,
      })),
      appointments: appointments.map((a) => ({
        id: a.id,
        appointmentNumber: a.appointmentNumber,
        customerName: a.customer.fullName,
        appointmentDate: a.appointmentDate instanceof Date ? a.appointmentDate.toISOString().split('T')[0] : String(a.appointmentDate),
        status: a.status,
      })),
      services: services.map((s) => ({
        id: s.id,
        serviceCode: s.serviceCode,
        name: s.name,
        price: s.price.toString(),
        sectionName: s.section?.name,
      })),
    };
  }
}

