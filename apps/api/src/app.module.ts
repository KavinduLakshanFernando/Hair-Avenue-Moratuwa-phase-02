import { ExecutionContext, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import configuration from './config/configuration';
import { validateEnv } from './config/config.schema';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { AuditModule } from './modules/audit/audit.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { CustomersModule } from './modules/customers/customers.module';
import { SectionsModule } from './modules/sections/sections.module';
import { ServiceCategoriesModule } from './modules/service-categories/service-categories.module';
import { ServicesModule } from './modules/services/services.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { BankingModule } from './modules/banking/banking.module';
import { CardTerminalsModule } from './modules/card-terminals/card-terminals.module';
import { PaymentRoutingModule } from './modules/payment-routing/payment-routing.module';
import { CashDrawerModule } from './modules/cash-drawer/cash-drawer.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ProductCategoriesModule } from './modules/product-categories/product-categories.module';
import { ProductsModule } from './modules/products/products.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ImportsModule } from './modules/imports/imports.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { CustomerDisplayModule } from './modules/customer-display/customer-display.module';
import { SmsModule } from './modules/sms/sms.module';
import { VouchersModule } from './modules/vouchers/vouchers.module';
import { RetailUnitsModule } from './modules/retail-units/retail-units.module';
import { OpeningStockEntriesModule } from './modules/opening-stock-entries/opening-stock-entries.module';
import { RetailStockMigrationModule } from './modules/retail-stock-migration/retail-stock-migration.module';
import { RetailBrandsModule } from './modules/retail-brands/retail-brands.module';
import { QuickStockReceiveModule } from './modules/quick-stock-receive/quick-stock-receive.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { SupplierInvoicesModule } from './modules/supplier-invoices/supplier-invoices.module';
import { SupplierPaymentsModule } from './modules/supplier-payments/supplier-payments.module';
import { GrnModule } from './modules/grn/grn.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { HttpMutationAuditInterceptor } from './common/interceptors/http-mutation-audit.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 100,
      },
      {
        name: 'auth',
        ttl: 60000,
        limit: 10,
        skipIf: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{ url?: string; originalUrl?: string }>();
          const path = req.originalUrl ?? req.url ?? '';
          return !path.includes('/auth/');
        },
      },
    ]),
    DatabaseModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    AuditModule,
    EmployeesModule,
    CustomersModule,
    SectionsModule,
    ServiceCategoriesModule,
    ServicesModule,
    AppointmentsModule,
    BankingModule,
    CardTerminalsModule,
    PaymentRoutingModule,
    CashDrawerModule,
    InvoicesModule,
    PaymentsModule,
    ProductCategoriesModule,
    ProductsModule,
    InventoryModule,
    ImportsModule,
    VouchersModule,
    RetailUnitsModule,
    OpeningStockEntriesModule,
    RetailStockMigrationModule,
    RetailBrandsModule,
    QuickStockReceiveModule,
    SuppliersModule,
    SupplierInvoicesModule,
    SupplierPaymentsModule,
    GrnModule,
    ExpensesModule,
    DashboardModule,
    CustomerDisplayModule,
    SmsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: HttpMutationAuditInterceptor,
    },
  ],
})
export class AppModule {}
