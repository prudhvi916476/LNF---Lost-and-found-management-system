import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import * as Joi from 'joi';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ItemsModule } from './modules/items/items.module';
import { SearchModule } from './modules/search/search.module';
import { MatchingModule } from './modules/matching/matching.module';
import { ClaimsModule } from './modules/claims/claims.module';
import { ChatModule } from './modules/chat/chat.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { QrModule } from './modules/qr/qr.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { ReputationModule } from './modules/reputation/reputation.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AdminModule } from './modules/admin/admin.module';
import { VerificationModule } from './modules/verification/verification.module';
import { EmailModule } from './modules/email/email.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    // Configuration with full env validation
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validationSchema: Joi.object({
        NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
        PORT: Joi.number().default(3001),
        FRONTEND_URL: Joi.string().optional().allow('').default('http://localhost:3000'),
        API_URL: Joi.string().optional().allow(''),
        RENDER_EXTERNAL_URL: Joi.string().optional().allow(''),
        JWT_SECRET: Joi.string().required(),
        JWT_EXPIRES_IN: Joi.string().default('15m'),
        JWT_REFRESH_SECRET: Joi.string().required(),
        JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
        DATABASE_URL: Joi.string().optional().allow(''),
        DATABASE_HOST: Joi.string().optional().allow(''),
        DATABASE_PORT: Joi.number().optional(),
        DATABASE_NAME: Joi.string().optional().allow(''),
        DATABASE_USER: Joi.string().optional().allow(''),
        DATABASE_PASSWORD: Joi.string().optional().allow(''),
        DB_SYNCHRONIZE: Joi.string().valid('true', 'false').optional(),
        GOOGLE_CLIENT_ID: Joi.string().optional().allow(''),
        GOOGLE_CLIENT_SECRET: Joi.string().optional().allow(''),
        GOOGLE_CALLBACK_URL: Joi.string().optional().allow(''),
        RECAPTCHA_SECRET_KEY: Joi.string().optional().allow(''),
        // SMTP (optional – fallback to console log if not set)
        SMTP_HOST: Joi.string().optional().allow(''),
        SMTP_PORT: Joi.number().optional().default(587),
        SMTP_USER: Joi.string().optional().allow(''),
        SMTP_PASSWORD: Joi.string().optional().allow(''),
        SMTP_FROM_EMAIL: Joi.string().email().optional().allow(''),
      }),
    }),

    // Database
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get('NODE_ENV') === 'production';
        const dbUrl = config.get<string>('DATABASE_URL')?.trim();
        const dbHost = config.get<string>('DATABASE_HOST')?.trim();
        const isPostgres = !!dbUrl || !!dbHost;
        const dbSyncFlag = config.get<string>('DB_SYNCHRONIZE');
        // Default synchronize to true unless explicitly disabled so fresh free-tier DBs auto-initialize tables
        const synchronize = dbSyncFlag ? dbSyncFlag === 'true' : true;
        const isLocalDb =
          (dbUrl && (dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1') || dbUrl.includes('sslmode=disable'))) ||
          (dbHost && (dbHost === 'localhost' || dbHost === '127.0.0.1'));

        if (!isPostgres && isProduction) {
          console.warn('[Database] WARNING: Neither DATABASE_URL nor DATABASE_HOST was provided in production. Defaulting to local sqlite fallback.');
        }

        return {
          type: isPostgres ? 'postgres' : 'sqlite',
          ...(isPostgres
            ? dbUrl
              ? {
                  url: dbUrl,
                  ssl: isLocalDb ? false : { rejectUnauthorized: false },
                  extra: {
                    connectionTimeoutMillis: 15000,
                    idleTimeoutMillis: 30000,
                    max: 10,
                  },
                }
              : {
                  host: dbHost,
                  port: config.get<number>('DATABASE_PORT') || 5432,
                  database: config.get<string>('DATABASE_NAME'),
                  username: config.get<string>('DATABASE_USER'),
                  password: config.get<string>('DATABASE_PASSWORD'),
                  ssl: isLocalDb ? false : { rejectUnauthorized: false },
                  extra: {
                    connectionTimeoutMillis: 15000,
                    idleTimeoutMillis: 30000,
                    max: 10,
                  },
                }
            : {
                database: 'database.sqlite',
              }),
          entities: [
            __dirname + '/database/entities/**/*.entity{.ts,.js}',
            __dirname + '/database/entities/all-entities{.ts,.js}'
          ],
          synchronize,
          logging: !isProduction,
        } as any;
      },
    }),

    // Rate limiting — global (60 req/min) + auth-specific (10 req/min)
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 60,
      },
    ]),

    // Scheduled tasks
    ScheduleModule.forRoot(),

    // Feature modules
    AuthModule,
    UsersModule,
    ItemsModule,
    SearchModule,
    MatchingModule,
    ClaimsModule,
    ChatModule,
    NotificationsModule,
    UploadsModule,
    QrModule,
    OrganizationsModule,
    ReputationModule,
    AnalyticsModule,
    AdminModule,
    VerificationModule,
    EmailModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
