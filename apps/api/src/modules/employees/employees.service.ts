import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { normalizePhoneNumber } from '@/modules/customers/utils/phone-normalizer';
import { parseImportDate } from './utils/date-parser';
import {
  BulkEmployeeImportDto,
  BulkEmployeeImportResponseDto,
  BulkEmployeeRowDto,
  BulkEmployeeValidateDto,
  BulkEmployeeValidateResponseDto,
  CreateEmployeeDto,
  DesignationHistoryItemDto,
  EmployeeDetailResponseDto,
  EmployeeIssuedSalesPerformanceDto,
  EmployeeQueryDto,
  EmployeeResponseDto,
  EmployeeRowValidationResult,
  LinkUserAccountDto,
  PaginatedEmployeesResponseDto,
  ToggleEmployeeStatusDto,
  UpdateEmployeeDto,
} from './dto';

@Injectable()
export class EmployeesService {
  private readonly logger = new Logger(EmployeesService.name);

  private readonly employeeStandardInclude = {
    designation: true,
    sectionAssignments: {
      include: {
        section: true,
      },
    },
    userAccount: {
      select: {
        id: true,
        username: true,
        email: true,
        isActive: true,
      },
    },
  };

  private readonly employeeDetailInclude = {
    ...this.employeeStandardInclude,
    designationHistory: {
      orderBy: { effectiveDate: 'desc' as const },
      include: {
        designation: true,
        previousDesignation: true,
      },
    },
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: EmployeeQueryDto): Promise<PaginatedEmployeesResponseDto> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { employeeCode: { contains: s, mode: 'insensitive' } },
        { fullName: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
      ];
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.designationId) {
      where.designationId = query.designationId;
    }

    if (query.section) {
      where.sectionAssignments = {
        some: {
          section: {
            code: query.section.toUpperCase(),
          },
        },
      };
    }

    if (query.incompleteOnly) {
      where.OR = [
        ...(where.OR ? [{ AND: [{ OR: where.OR }] }] : []),
        { phone: null },
        { phone: '' },
        { designationId: null },
        { sectionAssignments: { none: {} } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: this.employeeStandardInclude,
      }),
      this.prisma.employee.count({ where }),
    ]);

    const responses = items.map((item) => this.toEmployeeResponse(item));

    if (query.includePerformanceStats !== false) {
      const performanceMap = await this.getIssuedSalesPerformanceForPerformers(
        responses.map((r) => r.id),
        query.performanceStartDate,
        query.performanceEndDate,
      );
      for (const employee of responses) {
        employee.issuedSalesPerformance =
          performanceMap.get(employee.id) ?? {
            issuedLineCount: 0,
            issuedSalesTotal: '0.00',
          };
      }
    }

    return {
      items: responses,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async findById(id: string): Promise<EmployeeDetailResponseDto> {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: this.employeeDetailInclude,
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    return this.toEmployeeDetailResponse(employee);
  }

  async findHairdressers(): Promise<EmployeeResponseDto[]> {
    const hairdressers = await this.prisma.employee.findMany({
      where: {
        isActive: true,
        designation: {
          canPerformServices: true,
          isActive: true,
        },
      },
      orderBy: { fullName: 'asc' },
      include: this.employeeStandardInclude,
    });

    return hairdressers.map((item) => this.toEmployeeResponse(item));
  }

  /**
   * Concurrency-safe atomic employee code generation using PostgreSQL sequence.
   */
  async generateEmployeeCode(tx?: Prisma.TransactionClient): Promise<string> {
    const client = tx || this.prisma;
    try {
      const [res] = await client.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('employee_code_seq') as nextval`;
      if (res && res.nextval !== undefined) {
        return `EMP-${String(res.nextval).padStart(4, '0')}`;
      }
    } catch {
      this.logger.warn('PostgreSQL sequence employee_code_seq not available; falling back to transaction count.');
    }

    const count = await client.employee.count();
    return `EMP-${String(count + 1).padStart(4, '0')}`;
  }

  async create(
    dto: CreateEmployeeDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<EmployeeDetailResponseDto> {
    const normalizedCode = dto.employeeCode
      ? dto.employeeCode.trim().toUpperCase()
      : await this.generateEmployeeCode();

    // Check unique employee code
    const existingCode = await this.prisma.employee.findUnique({
      where: { employeeCode: normalizedCode },
    });

    if (existingCode) {
      throw new ConflictException(`Employee code "${normalizedCode}" is already in use`);
    }

    // Check optional memberNo uniqueness
    if (dto.memberNo) {
      const existingMemberNo = await this.prisma.employee.findUnique({
        where: { memberNo: dto.memberNo },
      });
      if (existingMemberNo) {
        throw new ConflictException(`Member number "${dto.memberNo}" is already in use`);
      }
    }

    // Check optional nic uniqueness
    if (dto.nic) {
      const cleanNic = dto.nic.trim();
      const existingNic = await this.prisma.employee.findUnique({
        where: { nic: cleanNic },
      });
      if (existingNic) {
        throw new ConflictException(`NIC "${cleanNic}" is already in use`);
      }
    }

    // Verify designation exists and is active if provided
    let designation: any = null;
    if (dto.designationId) {
      designation = await this.prisma.employeeDesignation.findUnique({
        where: { id: dto.designationId },
      });

      if (!designation) {
        throw new NotFoundException(`Designation with ID ${dto.designationId} not found`);
      }

      if (!designation.isActive) {
        throw new BadRequestException(`Cannot assign inactive designation "${designation.name}"`);
      }
    }

    // Validate and normalize phone number if provided
    let cleanPhone: string | null = null;
    if (dto.phone) {
      const phoneNorm = normalizePhoneNumber(dto.phone);
      if (!phoneNorm.isValid || !phoneNorm.normalized) {
        throw new BadRequestException(phoneNorm.errorMessage || 'Invalid contact phone number format.');
      }
      cleanPhone = phoneNorm.normalized;
    }

    // Resolve section IDs if assignedSections is provided
    const sectionIds = await this.resolveSectionIds(dto.assignedSections || []);

    const joinDate = dto.joinDate ? new Date(dto.joinDate) : new Date();
    const exitDate = dto.exitDate ? new Date(dto.exitDate) : null;
    const now = new Date();
    const isActive = exitDate ? exitDate > now : true;

    const createdEmployee = await this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.create({
        data: {
          employeeCode: normalizedCode,
          memberNo: dto.memberNo ?? null,
          fullName: dto.fullName.trim(),
          nameWithInitials: dto.nameWithInitials?.trim() || null,
          displayName: dto.displayName?.trim() || null,
          nic: dto.nic?.trim() || null,
          phone: cleanPhone,
          email: dto.email?.trim().toLowerCase() || null,
          address: dto.address?.trim() || null,
          joinDate,
          exitDate,
          designationId: dto.designationId || null,
          isActive,
          notes: dto.notes?.trim() || null,
          createdById: actorId,
          updatedById: actorId,
          sectionAssignments: {
            create: sectionIds.map((sectionId) => ({
              sectionId,
              assignedById: actorId,
            })),
          },
        },
      });

      // Record initial designation history entry if designation is provided
      if (dto.designationId) {
        await tx.employeeDesignationHistory.create({
          data: {
            employeeId: emp.id,
            designationId: dto.designationId,
            previousDesignationId: null,
            changedById: actorId,
            reason: 'Initial designation assignment upon employee creation',
            effectiveDate: joinDate,
          },
        });
      }

      return tx.employee.findUniqueOrThrow({
        where: { id: emp.id },
        include: this.employeeDetailInclude,
      });
    });

    await this.auditService.logEvent({
      action: 'EMPLOYEE_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: createdEmployee.id,
      targetType: 'EMPLOYEE',
      details: {
        employeeCode: createdEmployee.employeeCode,
        fullName: createdEmployee.fullName,
        designation: designation?.name || null,
        assignedSections: createdEmployee.sectionAssignments.map((sa) => sa.section.code),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toEmployeeDetailResponse(createdEmployee);
  }

  async update(
    id: string,
    dto: UpdateEmployeeDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<EmployeeDetailResponseDto> {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        designation: true,
        sectionAssignments: {
          include: { section: true },
        },
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    const updateData: {
      memberNo?: number | null;
      fullName?: string;
      nameWithInitials?: string | null;
      displayName?: string | null;
      nic?: string | null;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      joinDate?: Date;
      exitDate?: Date | null;
      isActive?: boolean;
      designationId?: string | null;
      notes?: string | null;
      updatedById: string;
    } = {
      updatedById: actorId,
    };

    if (dto.memberNo !== undefined) {
      if (dto.memberNo !== null && dto.memberNo !== employee.memberNo) {
        const existingMemberNo = await this.prisma.employee.findUnique({
          where: { memberNo: dto.memberNo },
        });
        if (existingMemberNo && existingMemberNo.id !== id) {
          throw new ConflictException(`Member number "${dto.memberNo}" is already in use`);
        }
      }
      updateData.memberNo = dto.memberNo;
    }

    if (dto.fullName !== undefined) {
      updateData.fullName = dto.fullName.trim();
    }

    if (dto.nameWithInitials !== undefined) {
      updateData.nameWithInitials = dto.nameWithInitials ? dto.nameWithInitials.trim() : null;
    }

    if (dto.displayName !== undefined) {
      updateData.displayName = dto.displayName ? dto.displayName.trim() : null;
    }

    if (dto.nic !== undefined) {
      if (dto.nic !== null && dto.nic.trim() !== employee.nic) {
        const cleanNic = dto.nic.trim();
        const existingNic = await this.prisma.employee.findUnique({
          where: { nic: cleanNic },
        });
        if (existingNic && existingNic.id !== id) {
          throw new ConflictException(`NIC "${cleanNic}" is already in use`);
        }
        updateData.nic = cleanNic;
      } else {
        updateData.nic = dto.nic ? dto.nic.trim() : null;
      }
    }

    if (dto.phone !== undefined) {
      if (dto.phone) {
        const phoneNorm = normalizePhoneNumber(dto.phone);
        if (!phoneNorm.isValid || !phoneNorm.normalized) {
          throw new BadRequestException(phoneNorm.errorMessage || 'Invalid contact phone number format.');
        }
        updateData.phone = phoneNorm.normalized;
      } else {
        updateData.phone = null;
      }
    }

    if (dto.email !== undefined) {
      updateData.email = dto.email ? dto.email.trim().toLowerCase() : null;
    }

    if (dto.address !== undefined) {
      updateData.address = dto.address ? dto.address.trim() : null;
    }

    if (dto.joinDate !== undefined) {
      updateData.joinDate = new Date(dto.joinDate);
    }

    if (dto.exitDate !== undefined) {
      if (dto.exitDate) {
        const exitDate = new Date(dto.exitDate);
        updateData.exitDate = exitDate;
        const now = new Date();
        updateData.isActive = exitDate > now;
      } else {
        updateData.exitDate = null;
      }
    }

    if (dto.notes !== undefined) {
      updateData.notes = dto.notes ? dto.notes.trim() : null;
    }

    let isDesignationChanged = false;
    let newDesignationName = '';

    if (dto.designationId !== undefined && dto.designationId !== employee.designationId) {
      if (dto.designationId) {
        const newDesignation = await this.prisma.employeeDesignation.findUnique({
          where: { id: dto.designationId },
        });

        if (!newDesignation) {
          throw new NotFoundException(`Designation with ID ${dto.designationId} not found`);
        }

        if (!newDesignation.isActive) {
          throw new BadRequestException(`Cannot assign inactive designation "${newDesignation.name}"`);
        }

        updateData.designationId = dto.designationId;
        isDesignationChanged = true;
        newDesignationName = newDesignation.name;
      } else {
        updateData.designationId = null;
        isDesignationChanged = true;
        newDesignationName = 'None';
      }
    }

    let newSectionIds: string[] | null = null;
    if (dto.assignedSections !== undefined) {
      newSectionIds = await this.resolveSectionIds(dto.assignedSections);
    }

    const updatedEmployee = await this.prisma.$transaction(async (tx) => {
      if (isDesignationChanged && dto.designationId) {
        await tx.employeeDesignationHistory.create({
          data: {
            employeeId: id,
            designationId: dto.designationId,
            previousDesignationId: employee.designationId,
            changedById: actorId,
            reason: dto.designationChangeReason?.trim() || 'Designation updated by administrator',
            effectiveDate: new Date(),
          },
        });
      }

      if (newSectionIds !== null) {
        await tx.employeeSectionAssignment.deleteMany({
          where: { employeeId: id },
        });

        if (newSectionIds.length > 0) {
          await tx.employeeSectionAssignment.createMany({
            data: newSectionIds.map((sectionId) => ({
              employeeId: id,
              sectionId,
              assignedById: actorId,
            })),
          });
        }
      }

      await tx.employee.update({
        where: { id },
        data: updateData,
      });

      return tx.employee.findUniqueOrThrow({
        where: { id },
        include: this.employeeDetailInclude,
      });
    });

    const previousSections = employee.sectionAssignments.map((sa) => sa.section.code);
    const updatedSections = updatedEmployee.sectionAssignments.map((sa) => sa.section.code);

    await this.auditService.logEvent({
      action: 'EMPLOYEE_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updatedEmployee.id,
      targetType: 'EMPLOYEE',
      details: {
        employeeCode: updatedEmployee.employeeCode,
        fullName: updatedEmployee.fullName,
        changes: {
          ...(isDesignationChanged && {
            previousDesignation: employee.designation?.name || null,
            newDesignation: newDesignationName,
          }),
          ...(newSectionIds !== null && {
            previousSections,
            updatedSections,
          }),
        },
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toEmployeeDetailResponse(updatedEmployee);
  }

  async toggleStatus(
    id: string,
    dto: ToggleEmployeeStatusDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<EmployeeDetailResponseDto> {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    const updated = await this.prisma.employee.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: actorId,
      },
      include: this.employeeDetailInclude,
    });

    await this.auditService.logEvent({
      action: 'EMPLOYEE_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'EMPLOYEE',
      details: {
        employeeCode: updated.employeeCode,
        fullName: updated.fullName,
        previousIsActive: employee.isActive,
        isActive: dto.isActive,
        reason: dto.reason,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toEmployeeDetailResponse(updated);
  }

  async linkUserAccount(
    id: string,
    dto: LinkUserAccountDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<EmployeeDetailResponseDto> {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        userAccount: true,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    if (dto.userId) {
      const targetUser = await this.prisma.userAccount.findUnique({
        where: { id: dto.userId },
      });

      if (!targetUser) {
        throw new NotFoundException(`UserAccount with ID ${dto.userId} not found`);
      }

      if (targetUser.employeeId && targetUser.employeeId !== id) {
        throw new ConflictException(
          `User account "${targetUser.username}" is already linked to another employee (ID: ${targetUser.employeeId})`,
        );
      }

      if (employee.userAccount && employee.userAccount.id !== dto.userId) {
        throw new ConflictException(
          `Employee "${employee.fullName}" is already linked to user "${employee.userAccount.username}". Unlink the current user account first.`,
        );
      }

      await this.prisma.userAccount.update({
        where: { id: dto.userId },
        data: { employeeId: id },
      });

      await this.auditService.logEvent({
        action: 'EMPLOYEE_USER_ACCOUNT_LINKED',
        status: 'SUCCESS',
        actorId,
        targetId: id,
        targetType: 'EMPLOYEE',
        details: {
          employeeCode: employee.employeeCode,
          linkedUserId: dto.userId,
          linkedUsername: targetUser.username,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    } else {
      if (employee.userAccount) {
        await this.prisma.userAccount.update({
          where: { id: employee.userAccount.id },
          data: { employeeId: null },
        });

        await this.auditService.logEvent({
          action: 'EMPLOYEE_USER_ACCOUNT_UNLINKED',
          status: 'SUCCESS',
          actorId,
          targetId: id,
          targetType: 'EMPLOYEE',
          details: {
            employeeCode: employee.employeeCode,
            unlinkedUserId: employee.userAccount.id,
            unlinkedUsername: employee.userAccount.username,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
    }

    return this.findById(id);
  }

  async getDesignationHistory(id: string): Promise<DesignationHistoryItemDto[]> {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        designationHistory: {
          orderBy: { effectiveDate: 'desc' },
          include: {
            designation: true,
            previousDesignation: true,
          },
        },
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    return employee.designationHistory.map((item) => this.toHistoryItemDto(item));
  }

  // =========================================================================
  // BULK IMPORT & VALIDATION METHODS (Task 2, 3, 4)
  // =========================================================================

  /**
   * Validate rows parsed from CSV / Excel file before committing to the database.
   */
  async validateBulkImport(dto: BulkEmployeeValidateDto): Promise<BulkEmployeeValidateResponseDto> {
    const rows = dto.rows || [];
    const dateFormatHint = dto.dateFormat;

    // Fetch all existing active designations and sections to match by name or code
    const [allDesignations, allSections, existingEmployees] = await Promise.all([
      this.prisma.employeeDesignation.findMany(),
      this.prisma.section.findMany(),
      this.prisma.employee.findMany({
        select: {
          id: true,
          employeeCode: true,
          memberNo: true,
          nic: true,
          fullName: true,
        },
      }),
    ]);

    const designationNameMap = new Map<string, string>();
    allDesignations.forEach((d) => {
      designationNameMap.set(d.name.toLowerCase().trim(), d.id);
      designationNameMap.set(d.id, d.id);
    });

    const sectionCodeMap = new Map<string, string>();
    allSections.forEach((s) => {
      sectionCodeMap.set(s.code.toUpperCase().trim(), s.code);
      sectionCodeMap.set(s.name.toUpperCase().trim(), s.code);
    });

    const memberNoToEmp = new Map<number, { id: string; code: string }>();
    const nicToEmp = new Map<string, { id: string; code: string }>();
    const nameToEmp = new Map<string, { id: string; code: string }>();

    existingEmployees.forEach((emp) => {
      if (emp.memberNo) memberNoToEmp.set(emp.memberNo, { id: emp.id, code: emp.employeeCode });
      if (emp.nic) nicToEmp.set(emp.nic.toUpperCase().trim(), { id: emp.id, code: emp.employeeCode });
      nameToEmp.set(emp.fullName.toLowerCase().trim(), { id: emp.id, code: emp.employeeCode });
    });

    // Track duplicates WITHIN the uploaded payload
    const seenMemberNos = new Set<number>();
    const seenNics = new Set<string>();

    const validatedRows: EmployeeRowValidationResult[] = [];
    let validCount = 0;
    let invalidCount = 0;
    let newCount = 0;
    let updateCount = 0;
    let incompleteCount = 0;

    const now = new Date();

    for (const r of rows) {
      const errors: string[] = [];
      const warnings: string[] = [];
      let isRowValid = true;

      // 1. Full Name check
      const fullName = (r.fullName || '').trim();
      if (!fullName) {
        errors.push('Full Name is required');
        isRowValid = false;
      }

      // 2. Member No check
      let memberNo: number | undefined = undefined;
      if (r.memberNo !== undefined && r.memberNo !== null && String(r.memberNo).trim() !== '') {
        const num = Number(r.memberNo);
        if (isNaN(num) || num <= 0 || !Number.isInteger(num)) {
          errors.push(`Invalid legacy Member No: "${r.memberNo}" must be a positive integer`);
          isRowValid = false;
        } else {
          memberNo = num;
          if (seenMemberNos.has(num)) {
            errors.push(`Duplicate Member No ${num} in upload file`);
            isRowValid = false;
          } else {
            seenMemberNos.add(num);
          }
        }
      }

      // 3. NIC check
      let nic: string | undefined = undefined;
      if (r.nic && r.nic.trim()) {
        const cleanNic = r.nic.trim();
        nic = cleanNic;
        const nicUpper = cleanNic.toUpperCase();
        if (seenNics.has(nicUpper)) {
          errors.push(`Duplicate NIC "${cleanNic}" in upload file`);
          isRowValid = false;
        } else {
          seenNics.add(nicUpper);
        }
      }

      // 4. Phone check (optional for legacy imports)
      let phone: string | undefined = undefined;
      if (r.phone && r.phone.trim()) {
        const norm = normalizePhoneNumber(r.phone);
        if (!norm.isValid || !norm.normalized) {
          errors.push(`Invalid phone format: "${r.phone}". ${norm.errorMessage || ''}`);
          isRowValid = false;
        } else {
          phone = norm.normalized;
        }
      } else {
        warnings.push('Phone number is missing; profile will be flagged as incomplete.');
      }

      // 5. Join Date check
      let joinDateIso: string = now.toISOString();
      if (r.joinDate && String(r.joinDate).trim()) {
        const pDate = parseImportDate(r.joinDate, dateFormatHint);
        if (!pDate.isValid || !pDate.date) {
          errors.push(`Invalid Joined Date: ${pDate.error || r.joinDate}`);
          isRowValid = false;
        } else {
          joinDateIso = pDate.date.toISOString();
          if (pDate.isAmbiguous) {
            warnings.push(`Ambiguous Joined Date "${r.joinDate}" parsed as DD/MM/YYYY`);
          }
        }
      }

      // 6. Exit Date check
      let exitDateIso: string | null = null;
      let computedStatus: 'ACTIVE' | 'INACTIVE' = 'ACTIVE';
      if (r.exitDate && String(r.exitDate).trim()) {
        const pExit = parseImportDate(r.exitDate, dateFormatHint);
        if (!pExit.isValid || !pExit.date) {
          errors.push(`Invalid Exit Date: ${pExit.error || r.exitDate}`);
          isRowValid = false;
        } else {
          exitDateIso = pExit.date.toISOString();
          if (pExit.isAmbiguous) {
            warnings.push(`Ambiguous Exit Date "${r.exitDate}" parsed as DD/MM/YYYY`);
          }
          // Employment status logic: past exit date -> INACTIVE, future exit date -> ACTIVE
          computedStatus = pExit.date <= now ? 'INACTIVE' : 'ACTIVE';
        }
      }

      // 7. Designation check (optional for legacy imports)
      let designationId: string | null = null;
      let designationName: string | null = null;
      if (r.designation && r.designation.trim()) {
        const desigKey = r.designation.trim().toLowerCase();
        const foundId = designationNameMap.get(desigKey);
        if (foundId) {
          designationId = foundId;
          const matchedObj = allDesignations.find((d) => d.id === foundId);
          designationName = matchedObj?.name || r.designation;
        } else {
          warnings.push(`Designation "${r.designation}" does not exist; will be left unassigned.`);
        }
      } else {
        warnings.push('Job designation is missing; profile will be flagged as incomplete.');
      }

      // 8. Sections check
      const assignedSections: string[] = [];
      if (r.assignedSections && Array.isArray(r.assignedSections)) {
        for (const sec of r.assignedSections) {
          const upperSec = sec.toUpperCase().trim();
          if (sectionCodeMap.has(upperSec)) {
            assignedSections.push(sectionCodeMap.get(upperSec)!);
          }
        }
      }
      if (assignedSections.length === 0) {
        warnings.push('Assigned business section is missing; profile will be flagged as incomplete.');
      }

      // 9. Existing match determination
      let action: 'CREATE' | 'UPDATE' | 'SKIP' = 'CREATE';
      let existingEmployeeId: string | undefined = undefined;
      let existingEmployeeCode: string | undefined = undefined;

      if (memberNo && memberNoToEmp.has(memberNo)) {
        const match = memberNoToEmp.get(memberNo)!;
        action = 'UPDATE';
        existingEmployeeId = match.id;
        existingEmployeeCode = match.code;
        warnings.push(`Matches existing employee ${match.code} by Member No ${memberNo}`);
      } else if (nic && nicToEmp.has(nic.toUpperCase().trim())) {
        const match = nicToEmp.get(nic.toUpperCase().trim())!;
        action = 'UPDATE';
        existingEmployeeId = match.id;
        existingEmployeeCode = match.code;
        warnings.push(`Matches existing employee ${match.code} by NIC "${nic}"`);
      } else if (fullName && nameToEmp.has(fullName.toLowerCase().trim())) {
        const match = nameToEmp.get(fullName.toLowerCase().trim())!;
        warnings.push(`Notice: Same full name as existing employee ${match.code}`);
      }

      // Incomplete profile calculation: missing phone OR designation OR sections
      const isIncomplete = !phone || !designationId || assignedSections.length === 0;
      if (isIncomplete) incompleteCount++;

      if (isRowValid) {
        validCount++;
        if (action === 'CREATE') newCount++;
        if (action === 'UPDATE') updateCount++;
      } else {
        invalidCount++;
      }

      validatedRows.push({
        rowIndex: r.rowIndex,
        memberNo,
        fullName,
        nameWithInitials: r.nameWithInitials?.trim() || undefined,
        nic,
        phone,
        email: r.email?.trim() || undefined,
        joinDate: joinDateIso,
        exitDate: exitDateIso,
        designationId,
        designationName,
        assignedSections,
        computedStatus,
        isIncomplete,
        action,
        existingEmployeeId,
        existingEmployeeCode,
        isValid: isRowValid,
        errors,
        warnings,
      });
    }

    return {
      totalRows: rows.length,
      validRows: validCount,
      invalidRows: invalidCount,
      newCount,
      updateCount,
      incompleteCount,
      rows: validatedRows,
    };
  }

  /**
   * Commit validated employee records into the database within safe transactions.
   */
  async executeBulkImport(
    dto: BulkEmployeeImportDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<BulkEmployeeImportResponseDto> {
    // First run validation
    const validation = await this.validateBulkImport({
      rows: dto.rows,
      dateFormat: dto.dateFormat,
    });

    const updateExisting = dto.updateExisting !== false;
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    let incompleteProfilesCount = 0;

    const details: Array<{
      rowIndex: number;
      fullName: string;
      memberNo?: number;
      nic?: string;
      status: 'CREATED' | 'UPDATED' | 'SKIPPED' | 'FAILED';
      employeeCode?: string;
      message?: string;
    }> = [];

    // Pre-resolve section IDs
    const allSections = await this.prisma.section.findMany();
    const sectionMap = new Map<string, string>();
    allSections.forEach((s) => sectionMap.set(s.code.toUpperCase(), s.id));

    // Process valid rows
    for (const row of validation.rows) {
      if (!row.isValid) {
        failedCount++;
        details.push({
          rowIndex: row.rowIndex,
          fullName: row.fullName,
          memberNo: row.memberNo,
          nic: row.nic,
          status: 'FAILED',
          message: row.errors.join('; '),
        });
        continue;
      }

      if (row.action === 'UPDATE' && !updateExisting) {
        skippedCount++;
        details.push({
          rowIndex: row.rowIndex,
          fullName: row.fullName,
          memberNo: row.memberNo,
          nic: row.nic,
          status: 'SKIPPED',
          employeeCode: row.existingEmployeeCode,
          message: 'Skipped: Employee already exists and updateExisting is false',
        });
        continue;
      }

      const joinDate = row.joinDate ? new Date(row.joinDate) : new Date();
      const exitDate = row.exitDate ? new Date(row.exitDate) : null;
      const isActive = row.computedStatus === 'ACTIVE';

      try {
        if (row.action === 'UPDATE' && row.existingEmployeeId) {
          // Update existing employee safely
          await this.prisma.$transaction(async (tx) => {
            const current = await tx.employee.findUniqueOrThrow({
              where: { id: row.existingEmployeeId },
            });

            await tx.employee.update({
              where: { id: row.existingEmployeeId },
              data: {
                memberNo: row.memberNo ?? current.memberNo,
                fullName: row.fullName || current.fullName,
                nameWithInitials: row.nameWithInitials ?? current.nameWithInitials,
                nic: row.nic ?? current.nic,
                phone: row.phone ?? current.phone,
                email: row.email ?? current.email,
                joinDate: row.joinDate ? joinDate : current.joinDate,
                exitDate: row.exitDate !== undefined ? exitDate : current.exitDate,
                isActive,
                designationId: row.designationId ?? current.designationId,
                updatedById: actorId,
              },
            });

            // Update sections if provided
            if (row.assignedSections && row.assignedSections.length > 0) {
              const targetSectionIds = row.assignedSections
                .map((code) => sectionMap.get(code.toUpperCase()))
                .filter((id): id is string => Boolean(id));

              if (targetSectionIds.length > 0) {
                await tx.employeeSectionAssignment.deleteMany({
                  where: { employeeId: row.existingEmployeeId },
                });
                await tx.employeeSectionAssignment.createMany({
                  data: targetSectionIds.map((sectionId) => ({
                    employeeId: row.existingEmployeeId!,
                    sectionId,
                    assignedById: actorId,
                  })),
                });
              }
            }
          });

          updatedCount++;
          if (row.isIncomplete) incompleteProfilesCount++;
          details.push({
            rowIndex: row.rowIndex,
            fullName: row.fullName,
            memberNo: row.memberNo,
            nic: row.nic,
            status: 'UPDATED',
            employeeCode: row.existingEmployeeCode,
            message: 'Successfully updated existing employee',
          });
        } else {
          // Create new employee with auto-generated code
          const employeeCode = await this.generateEmployeeCode();

          const targetSectionIds = (row.assignedSections || [])
            .map((code) => sectionMap.get(code.toUpperCase()))
            .filter((id): id is string => Boolean(id));

          await this.prisma.$transaction(async (tx) => {
            const newEmp = await tx.employee.create({
              data: {
                employeeCode,
                memberNo: row.memberNo ?? null,
                fullName: row.fullName,
                nameWithInitials: row.nameWithInitials ?? null,
                nic: row.nic ?? null,
                phone: row.phone ?? null,
                email: row.email ?? null,
                joinDate,
                exitDate,
                designationId: row.designationId ?? null,
                isActive,
                notes: 'Imported via CSV/Excel Bulk Import',
                createdById: actorId,
                updatedById: actorId,
                sectionAssignments: {
                  create: targetSectionIds.map((sectionId) => ({
                    sectionId,
                    assignedById: actorId,
                  })),
                },
              },
            });

            if (row.designationId) {
              await tx.employeeDesignationHistory.create({
                data: {
                  employeeId: newEmp.id,
                  designationId: row.designationId,
                  previousDesignationId: null,
                  changedById: actorId,
                  reason: 'Initial assignment from bulk import',
                  effectiveDate: joinDate,
                },
              });
            }
          });

          createdCount++;
          if (row.isIncomplete) incompleteProfilesCount++;
          details.push({
            rowIndex: row.rowIndex,
            fullName: row.fullName,
            memberNo: row.memberNo,
            nic: row.nic,
            status: 'CREATED',
            employeeCode,
            message: 'Successfully created new employee',
          });
        }
      } catch (err: any) {
        failedCount++;
        details.push({
          rowIndex: row.rowIndex,
          fullName: row.fullName,
          memberNo: row.memberNo,
          nic: row.nic,
          status: 'FAILED',
          message: `Database error: ${err.message}`,
        });
      }
    }

    await this.auditService.logEvent({
      action: 'EMPLOYEE_BULK_IMPORTED',
      status: 'SUCCESS',
      actorId,
      targetType: 'EMPLOYEE',
      details: {
        totalRows: dto.rows.length,
        createdCount,
        updatedCount,
        skippedCount,
        failedCount,
        incompleteProfilesCount,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      totalRows: dto.rows.length,
      createdCount,
      updatedCount,
      skippedCount,
      failedCount,
      incompleteProfilesCount,
      details,
    };
  }

  private async resolveSectionIds(sectionCodesOrIds: string[]): Promise<string[]> {
    if (!sectionCodesOrIds || sectionCodesOrIds.length === 0) {
      return [];
    }

    const uniqueIdentifiers = Array.from(new Set(sectionCodesOrIds.map((s) => s.trim())));
    const sections = await this.prisma.section.findMany({
      where: {
        OR: [
          { code: { in: uniqueIdentifiers.map((s) => s.toUpperCase()) } },
          { id: { in: uniqueIdentifiers } },
        ],
      },
    });

    if (sections.length !== uniqueIdentifiers.length) {
      const foundIdentifiers = new Set(sections.flatMap((s) => [s.code.toUpperCase(), s.id]));
      const invalid = uniqueIdentifiers.filter(
        (idOrCode) =>
          !foundIdentifiers.has(idOrCode.toUpperCase()) && !foundIdentifiers.has(idOrCode),
      );
      throw new BadRequestException(
        `Invalid section identifier(s): ${invalid.join(', ')}`,
      );
    }

    return sections.map((s) => s.id);
  }

  /**
   * Sum issued invoice line totals where employee is performer (excludes VOID invoices).
   */
  private async getIssuedSalesPerformanceForPerformers(
    performerIds: string[],
    startDate?: string,
    endDate?: string,
  ): Promise<Map<string, EmployeeIssuedSalesPerformanceDto>> {
    const result = new Map<string, EmployeeIssuedSalesPerformanceDto>();
    if (performerIds.length === 0) {
      return result;
    }

    const invoiceWhere: Prisma.InvoiceWhereInput = { status: 'ISSUED' };
    if (startDate || endDate) {
      const issuedAt: Prisma.DateTimeFilter = {};
      if (startDate) {
        issuedAt.gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        issuedAt.lte = end;
      }
      invoiceWhere.issuedAt = issuedAt;
    }

    const grouped = await this.prisma.invoiceLine.groupBy({
      by: ['performerId'],
      where: {
        performerId: { in: performerIds },
        invoice: invoiceWhere,
      },
      _sum: { lineTotal: true },
      _count: { _all: true },
    });

    for (const row of grouped) {
      const sales = row._sum.lineTotal ?? new Prisma.Decimal(0);
      result.set(row.performerId, {
        issuedLineCount: row._count._all,
        issuedSalesTotal: sales.toFixed(2),
      });
    }

    return result;
  }

  private toEmployeeResponse(record: {
    id: string;
    employeeCode: string;
    memberNo?: number | null;
    fullName: string;
    nameWithInitials?: string | null;
    displayName?: string | null;
    nic?: string | null;
    phone?: string | null;
    email: string | null;
    address: string | null;
    joinDate: Date;
    exitDate?: Date | null;
    designationId: string | null;
    isActive: boolean;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
    designation?: {
      id: string;
      name: string;
      description: string | null;
      canPerformServices: boolean;
      isActive: boolean;
    } | null;
    sectionAssignments?: Array<{
      section: {
        id: string;
        code: string;
        name: string;
      };
    }>;
    userAccount: {
      id: string;
      username: string;
      email: string;
      isActive: boolean;
    } | null;
  }): EmployeeResponseDto {
    const assignedSections = (record.sectionAssignments || []).map((sa) => sa.section.code);
    const assignedSectionDetails = (record.sectionAssignments || []).map((sa) => ({
      id: sa.section.id,
      code: sa.section.code,
      name: sa.section.name,
    }));

    const isIncomplete =
      !record.phone ||
      !record.designationId ||
      assignedSections.length === 0;

    return {
      id: record.id,
      employeeCode: record.employeeCode,
      memberNo: record.memberNo ?? null,
      fullName: record.fullName,
      nameWithInitials: record.nameWithInitials ?? null,
      displayName: record.displayName ?? null,
      nic: record.nic ?? null,
      phone: record.phone ?? null,
      email: record.email,
      address: record.address,
      joinDate: record.joinDate.toISOString(),
      exitDate: record.exitDate ? record.exitDate.toISOString() : null,
      designationId: record.designationId,
      designation: record.designation
        ? {
            id: record.designation.id,
            name: record.designation.name,
            description: record.designation.description,
            canPerformServices: record.designation.canPerformServices,
            isActive: record.designation.isActive,
          }
        : null,
      isActive: record.isActive,
      isIncomplete,
      assignedSections,
      assignedSectionDetails,
      notes: record.notes,
      linkedUserAccount: record.userAccount
        ? {
            id: record.userAccount.id,
            username: record.userAccount.username,
            email: record.userAccount.email,
            isActive: record.userAccount.isActive,
          }
        : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private toEmployeeDetailResponse(record: {
    id: string;
    employeeCode: string;
    memberNo?: number | null;
    fullName: string;
    nameWithInitials?: string | null;
    displayName?: string | null;
    nic?: string | null;
    phone?: string | null;
    email: string | null;
    address: string | null;
    joinDate: Date;
    exitDate?: Date | null;
    designationId: string | null;
    isActive: boolean;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
    designation?: {
      id: string;
      name: string;
      description: string | null;
      canPerformServices: boolean;
      isActive: boolean;
    } | null;
    sectionAssignments?: Array<{
      section: {
        id: string;
        code: string;
        name: string;
      };
    }>;
    userAccount: {
      id: string;
      username: string;
      email: string;
      isActive: boolean;
    } | null;
    designationHistory: Array<{
      id: string;
      designationId: string;
      previousDesignationId: string | null;
      changedById: string | null;
      reason: string | null;
      effectiveDate: Date;
      createdAt: Date;
      designation: {
        id: string;
        name: string;
        description: string | null;
        canPerformServices: boolean;
        isActive: boolean;
      };
      previousDesignation: {
        id: string;
        name: string;
        description: string | null;
        canPerformServices: boolean;
        isActive: boolean;
      } | null;
    }>;
  }): EmployeeDetailResponseDto {
    const base = this.toEmployeeResponse(record);
    return {
      ...base,
      designationHistory: record.designationHistory.map((item) =>
        this.toHistoryItemDto(item),
      ),
    };
  }

  private toHistoryItemDto(item: {
    id: string;
    designationId: string;
    previousDesignationId: string | null;
    changedById: string | null;
    reason: string | null;
    effectiveDate: Date;
    createdAt: Date;
    designation: {
      id: string;
      name: string;
      description: string | null;
      canPerformServices: boolean;
      isActive: boolean;
    };
    previousDesignation: {
      id: string;
      name: string;
      description: string | null;
      canPerformServices: boolean;
      isActive: boolean;
    } | null;
  }): DesignationHistoryItemDto {
    return {
      id: item.id,
      designation: {
        id: item.designation.id,
        name: item.designation.name,
        description: item.designation.description,
        canPerformServices: item.designation.canPerformServices,
        isActive: item.designation.isActive,
      },
      previousDesignation: item.previousDesignation
        ? {
            id: item.previousDesignation.id,
            name: item.previousDesignation.name,
            description: item.previousDesignation.description,
            canPerformServices: item.previousDesignation.canPerformServices,
            isActive: item.previousDesignation.isActive,
          }
        : null,
      changedById: item.changedById,
      reason: item.reason,
      effectiveDate: item.effectiveDate.toISOString(),
      createdAt: item.createdAt.toISOString(),
    };
  }
}
