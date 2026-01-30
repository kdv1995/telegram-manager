import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { UpdatesStreamModule } from './updates-stream.module';
import { UpdatesController } from './updates.controller';
import { UpdatesService } from './updates.service';
import { Env } from '../config/env';
import { JwtStreamGuard } from '../auth/jwt-stream.guard';

@Module({
  imports: [
    UpdatesStreamModule,
    ConfigModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: '30d' },
      }),
    }),
  ],
  controllers: [UpdatesController],
  providers: [UpdatesService, JwtStreamGuard],
  exports: [UpdatesService],
})
export class UpdatesModule {}
