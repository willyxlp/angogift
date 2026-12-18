import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma.service';
import { AuthGuard, Public } from './common/auth';
import { CommonModule } from './common/audit.service';
import { StoreAccessModule } from './common/store-access.service';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { AccountModule } from './account/account.module';
import { OrdersModule } from './orders/orders.module';
import { MerchantModule } from './merchant/merchant.module';
import { CourierModule } from './courier/courier.module';
import { AdminModule } from './admin/admin.module';
import { UploadsModule } from './uploads/uploads.module';
import { ChatModule } from './chat/chat.module';
import { GeoModule } from './geo/geo.module';

@Controller()
class HealthController {
  @Public() @Get('health') health() { return { ok: true }; }
}

@Controller('config')
class PublicConfigController {
  /** Lets the web app know which optional features this server has turned on. */
  @Public() @Get() config() {
    return {
      imageUploads: !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      sandboxPayments: (process.env.MCX_PROVIDER ?? 'sandbox') === 'sandbox',
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({ secret: process.env.JWT_SECRET!, signOptions: { expiresIn: '30d' } }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    CommonModule,
    StoreAccessModule,
    AuthModule,
    CatalogModule,
    AccountModule,
    OrdersModule,
    MerchantModule,
    CourierModule,
    AdminModule,
    UploadsModule,
    ChatModule,
    GeoModule,
  ],
  controllers: [HealthController, PublicConfigController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
