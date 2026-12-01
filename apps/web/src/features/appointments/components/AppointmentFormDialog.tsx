import * as React from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  X,
  Calendar,
  Clock,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  AlertCircle,
  Scissors,
} from 'lucide-react';
import {
  createAppointmentSchema,
  type CreateAppointmentFormData,
} from '../schemas/appointment.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import {
  formatInSalonDateKey,
  formatInSalonTime,
  formatSalonTimeInputValue,
  isAppointmentStartInPast,
  salonLocalDateTimeToIso,
} from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { CustomerSearch } from '@/features/customers/components/CustomerSearch';
import { CustomerFormDialog } from '@/features/customers/components/CustomerFormDialog';
import type {
  AppointmentResponseDto,
  CustomerLookupItemDto,
  SectionResponseDto,
  ServiceResponseDto,
  EmployeeResponseDto,
} from '@/generated/api/model';

interface AppointmentFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  appointment?: AppointmentResponseDto | null;
  /** YYYY-MM-DD in salon timezone — used when booking from a calendar day column */
  prefillDateKey?: string | null;
}

export const AppointmentFormDialog: React.FC<AppointmentFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  appointment,
  prefillDateKey,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // External data states
  const [sections, setSections] = React.useState<SectionResponseDto[]>([]);
  const [services, setServices] = React.useState<ServiceResponseDto[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeResponseDto[]>([]);

  // Selected customer state
  const [selectedCustomer, setSelectedCustomer] = React.useState<CustomerLookupItemDto | null>(null);
  const [isCustomerRegisterOpen, setIsCustomerRegisterOpen] = React.useState(false);

  // Date and Time inputs
  const [datePart, setDatePart] = React.useState('');
  const [timePart, setTimePart] = React.useState('10:00');

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateAppointmentFormData>({
    resolver: zodResolver(createAppointmentSchema),
    defaultValues: {
      customerId: '',
      sectionId: '',
      appointmentDate: '',
      startTime: '',
      services: [],
      notes: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'services',
  });

  const selectedSectionId = watch('sectionId');
  const watchedServices = watch('services');

  // Load sections and employees on open
  React.useEffect(() => {
    if (!isOpen) return;

    setErrorMessage(null);
    let isMounted = true;

    // Fetch Sections
    customAxiosInstance<any>({ url: '/api/v1/sections', method: 'GET' })
      .then((res) => {
        if (!isMounted) return;
        const list: SectionResponseDto[] = Array.isArray(res) ? res : res?.data || [];
        // Filter out RETAIL
        const salonSections = list.filter((s) => s.code !== 'RETAIL' && s.isActive);
        setSections(salonSections);

        const currentSectionId = getValues('sectionId');
        if (!appointment && salonSections.length > 0 && !currentSectionId) {
          setValue('sectionId', salonSections[0].id);
        }
      })
      .catch(() => {
        if (isMounted) setSections([]);
      });

    // Fetch Employees (Stylists)
    customAxiosInstance<any>({ url: '/api/v1/employees', method: 'GET', params: { limit: 100, isActive: true } })
      .then((res) => {
        if (!isMounted) return;
        const list: EmployeeResponseDto[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.items)
            ? res.items
            : res?.data?.items || res?.data || [];
        setEmployees(list.filter((e) => e.isActive && (e.designation?.canPerformServices !== false)));
      })
      .catch(() => {
        if (isMounted) setEmployees([]);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, appointment, getValues, setValue]);

  const [isLoadingServices, setIsLoadingServices] = React.useState(false);

  // Load Services when sectionId changes
  React.useEffect(() => {
    if (!selectedSectionId) {
      setServices([]);
      setIsLoadingServices(false);
      return;
    }

    setIsLoadingServices(true);
    customAxiosInstance<any>({
      url: '/api/v1/services',
      method: 'GET',
      params: { sectionId: selectedSectionId, isActive: true, limit: 100 },
    })
      .then((res) => {
        const list: ServiceResponseDto[] = Array.isArray(res?.items)
          ? res.items
          : res?.data?.items || [];
        setServices(list);
      })
      .catch(() => setServices([]))
      .finally(() => setIsLoadingServices(false));
  }, [selectedSectionId]);

  // Initialize form for Create or Edit
  React.useEffect(() => {
    if (!isOpen) return;

    if (appointment) {
      const dateKey = formatInSalonDateKey(appointment.startTime);
      const timeKey = formatSalonTimeInputValue(appointment.startTime);

      setDatePart(dateKey);
      setTimePart(timeKey);

      setSelectedCustomer({
        id: appointment.customer.id,
        customerCode: appointment.customer.customerCode,
        fullName: appointment.customer.fullName,
        mobileNumber: appointment.customer.mobileNumber,
        normalizedMobileNumber: appointment.customer.normalizedMobileNumber,
        isActive: true,
        hasSharedPhone: false,
      });

      reset({
        customerId: appointment.customerId,
        sectionId: appointment.sectionId,
        appointmentDate: dateKey,
        startTime: appointment.startTime,
        services: (appointment.services || []).map((s) => ({
          serviceId: s.serviceId,
          performerId: s.performerId,
          durationMinutes: s.durationMinutes,
          notes: s.notes || '',
        })),
        notes: appointment.notes || '',
      });
    } else {
      const todayKey = formatInSalonDateKey(new Date());
      let dateKey = prefillDateKey?.trim() || todayKey;
      if (dateKey < todayKey) {
        dateKey = todayKey;
      }
      const defaultTime =
        dateKey === todayKey ? formatSalonTimeInputValue(new Date()) : '10:00';

      setDatePart(dateKey);
      setTimePart(defaultTime);
      setSelectedCustomer(null);

      reset({
        customerId: '',
        sectionId: '',
        appointmentDate: dateKey,
        startTime: salonLocalDateTimeToIso(dateKey, defaultTime),
        services: [],
        notes: '',
      });
    }
  }, [isOpen, appointment, prefillDateKey, reset]);

  // Sync datePart and timePart to startTime
  React.useEffect(() => {
    if (datePart && timePart) {
      setValue('startTime', salonLocalDateTimeToIso(datePart, timePart));
      setValue('appointmentDate', datePart);
    }
  }, [datePart, timePart, setValue]);

  // Calculate total duration & end time
  const totalDurationMinutes = React.useMemo(() => {
    return (watchedServices || []).reduce((acc, curr) => {
      const srv = services.find((s) => s.id === curr.serviceId);
      const dur = curr.durationMinutes ?? srv?.durationMinutes ?? 30;
      return acc + (dur || 0);
    }, 0);
  }, [watchedServices, services]);

  const estimatedEndTime = React.useMemo(() => {
    if (!datePart || !timePart || totalDurationMinutes <= 0) return null;
    const start = new Date(salonLocalDateTimeToIso(datePart, timePart));
    if (isNaN(start.getTime())) return null;
    return new Date(start.getTime() + totalDurationMinutes * 60 * 1000);
  }, [datePart, timePart, totalDurationMinutes]);

  // Eligible stylists: allow any active stylist who can perform services
  const eligibleStylists = React.useMemo(() => {
    return employees.filter((e) => {
      if (!e.isActive) return false;
      if (e.designation && e.designation.canPerformServices === false) return false;
      return true;
    });
  }, [employees]);

  if (!isOpen) return null;

  const minScheduleDate = formatInSalonDateKey(new Date());
  const isScheduleToday = datePart === minScheduleDate;
  const minScheduleTime = isScheduleToday ? formatSalonTimeInputValue(new Date()) : undefined;

  const handleSelectCustomer = (cust: CustomerLookupItemDto) => {
    setSelectedCustomer(cust);
    setValue('customerId', cust.id);
  };

  const handleAddServiceLine = () => {
    const firstService = services[0];
    const firstStylist = eligibleStylists[0];

    append({
      serviceId: firstService?.id || '',
      performerId: firstStylist?.id || '',
      durationMinutes: firstService?.durationMinutes || 30,
      notes: '',
    });
  };

  const onSubmit = async (data: CreateAppointmentFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (!appointment && isAppointmentStartInPast(data.startTime)) {
        setErrorMessage('Appointment cannot be scheduled in the past. Choose a current or future time.');
        setIsSubmitting(false);
        return;
      }

      if (appointment) {
        // Edit mode
        await customAxiosInstance({
          url: `/api/v1/appointments/${appointment.id}`,
          method: 'PATCH',
          data: {
            notes: data.notes || null,
            services: data.services.map((s) => ({
              serviceId: s.serviceId,
              performerId: s.performerId,
              durationMinutes: s.durationMinutes,
              notes: s.notes || null,
            })),
          },
        });
      } else {
        // Create mode
        await customAxiosInstance({
          url: '/api/v1/appointments',
          method: 'POST',
          data: {
            customerId: data.customerId,
            sectionId: data.sectionId,
            appointmentDate: data.appointmentDate || datePart,
            startTime: data.startTime,
            services: data.services.map((s) => ({
              serviceId: s.serviceId,
              performerId: s.performerId,
              durationMinutes: s.durationMinutes,
              notes: s.notes || null,
            })),
            notes: data.notes || null,
          },
        });
      }

      invalidateQueriesByDomain({ appointments: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save appointment. Please check availability.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain">
        <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 my-4 flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F6EAF2] text-[#70204F]">
                <Calendar size={18} />
              </div>
              <h3 className="font-bold text-slate-900 text-base">
                {appointment ? `Edit Appointment ${appointment.appointmentNumber}` : 'Schedule New Appointment'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit(onSubmit)(event);
            }}
            className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0"
          >
            {errorMessage && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircle size={16} className="text-rose-500 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium">{errorMessage}</div>
              </div>
            )}

            {/* 1 & 2 in responsive 2-column layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Customer Selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  1. Customer Details <span className="text-rose-500">*</span>
                </label>

                {selectedCustomer ? (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">
                          {selectedCustomer.fullName}
                        </h4>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {selectedCustomer.customerCode} • {selectedCustomer.mobileNumber}
                        </p>
                      </div>
                    </div>
                    {!appointment && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedCustomer(null);
                          setValue('customerId', '');
                        }}
                        className="text-xs text-slate-500 hover:text-slate-900 h-7 px-2"
                      >
                        Change
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <CustomerSearch
                      onSelectCustomer={handleSelectCustomer}
                      onCreateInline={() => setIsCustomerRegisterOpen(true)}
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                      <span>Search by mobile or name</span>
                      <button
                        type="button"
                        onClick={() => setIsCustomerRegisterOpen(true)}
                        className="inline-flex items-center gap-1 font-semibold text-[#70204F] hover:underline"
                      >
                        <UserPlus size={12} />
                        Register New Customer
                      </button>
                    </div>
                  </div>
                )}
                {errors.customerId && (
                  <p className="text-xs text-rose-500">{errors.customerId.message}</p>
                )}
              </div>

              {/* 2. Salon Section */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  2. Salon Business Section <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register('sectionId')}
                  disabled={Boolean(appointment)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-100"
                >
                  <option value="">Select Business Section...</option>
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} ({sec.code})
                    </option>
                  ))}
                </select>
                {errors.sectionId && (
                  <p className="text-xs text-rose-500">{errors.sectionId.message}</p>
                )}
              </div>
            </div>

            {/* 3. Schedule Date & Time */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                3. Date & Start Time <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <input
                    type="date"
                    min={!appointment ? minScheduleDate : undefined}
                    value={datePart}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (!appointment && next < minScheduleDate) {
                        setDatePart(minScheduleDate);
                        return;
                      }
                      setDatePart(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <input
                    type="time"
                    min={!appointment ? minScheduleTime : undefined}
                    value={timePart}
                    onChange={(e) => setTimePart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>
              {!appointment && (
                <p className="text-[11px] text-slate-500">
                  Times are in Asia/Colombo. Past dates and times cannot be booked.
                </p>
              )}

              {/* Estimated end time preview */}
              {estimatedEndTime && (
                <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <Clock size={14} className="text-slate-400" />
                  <span>
                    Estimated Interval: <strong className="text-slate-800">{timePart}</strong> to{' '}
                    <strong className="text-slate-800">
                      {formatInSalonTime(estimatedEndTime, { hour12: true })}
                    </strong>{' '}
                    ({totalDurationMinutes} mins total)
                  </span>
                </div>
              )}
            </div>

            {/* 4. Service Lines & Performing Hairdressers */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  4. Services & Hairdresser Line Items <span className="text-rose-500">*</span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddServiceLine}
                  disabled={!selectedSectionId || isLoadingServices}
                  className="h-7 text-xs flex items-center gap-1 bg-white hover:bg-slate-50 border-slate-300"
                >
                  <Plus size={13} />
                  Add Service Line
                </Button>
              </div>

              {isLoadingServices ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
                  <Scissors className="mx-auto h-8 w-8 text-slate-300 mb-1 animate-pulse" />
                  <p className="text-xs font-medium text-slate-700">Loading catalog services...</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Fetching active services for the selected section
                  </p>
                </div>
              ) : fields.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
                  <Scissors className="mx-auto h-8 w-8 text-slate-300 mb-1" />
                  <p className="text-xs font-medium text-slate-700">No services added yet</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {services.length === 0
                      ? 'No active services are configured for this section yet. Please configure services in Sections & Services.'
                      : 'Click "Add Service Line" to select salon treatments and assign stylists'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {fields.map((field, index) => {
                    return (
                      <div
                        key={field.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 relative group"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                          <span className="text-xs font-bold text-slate-700">
                            Line #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* Service Select */}
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Salon Service
                            </label>
                            <select
                              {...register(`services.${index}.serviceId`)}
                              onChange={(e) => {
                                const newSrvId = e.target.value;
                                setValue(`services.${index}.serviceId`, newSrvId);
                                const found = services.find((s) => s.id === newSrvId);
                                if (found?.durationMinutes) {
                                  setValue(`services.${index}.durationMinutes`, found.durationMinutes);
                                }
                              }}
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            >
                              <option value="">Select Service...</option>
                              {services.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name} ({s.serviceCode}) — LKR {s.price}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Hairdresser Select */}
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Assigned Stylist / Hairdresser <span className="text-rose-500">*</span>
                            </label>
                            <select
                              {...register(`services.${index}.performerId`)}
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-[#70204F] focus:outline-none"
                            >
                              <option value="">
                                {eligibleStylists.length === 0
                                  ? '-- No Stylists Assigned to this Section --'
                                  : 'Select Stylist...'}
                              </option>
                              {eligibleStylists.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.displayName || emp.fullName} ({emp.employeeCode} - {emp.designation?.name || 'Stylist'})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Duration */}
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Duration (Minutes)
                            </label>
                            <input
                              type="number"
                              {...register(`services.${index}.durationMinutes`, { valueAsNumber: true })}
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>

                          {/* Line Notes */}
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Service Notes (Optional)
                            </label>
                            <input
                              type="text"
                              {...register(`services.${index}.notes`)}
                              placeholder="e.g. Extra conditioner..."
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {errors.services && (
                <p className="text-xs text-rose-500">{errors.services.message}</p>
              )}
            </div>

            {/* 5. General Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wider">
                5. Appointment Notes (Optional)
              </label>
              <textarea
                {...register('notes')}
                rows={2}
                placeholder="Any special requests, refreshments, wedding VIP preferences..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting || fields.length === 0}
                onClick={() => void handleSubmit(onSubmit)()}
              >
                {isSubmitting
                  ? 'Scheduling...'
                  : appointment
                    ? 'Save Changes'
                    : 'Confirm & Book Appointment'}
              </Button>
            </div>
          </form>
        </div>
      </div>
      </AppModalPortal>

      {/* Inline Customer Registration Dialog */}
      <CustomerFormDialog
        isOpen={isCustomerRegisterOpen}
        onClose={() => setIsCustomerRegisterOpen(false)}
        onSuccess={() => {
          setIsCustomerRegisterOpen(false);
        }}
      />
    </>
  );
};
