import { Global, Module } from '@nestjs/common';

import { UpdatesStreamService } from './updates-stream.service';

@Global()
@Module({
  providers: [UpdatesStreamService],
  exports: [UpdatesStreamService],
})
export class UpdatesStreamModule {}
