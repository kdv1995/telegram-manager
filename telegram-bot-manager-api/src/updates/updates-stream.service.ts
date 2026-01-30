import { Injectable } from '@nestjs/common';
import { Observable, Subject, map } from 'rxjs';

import { BotUpdateResponse } from './updates.types';

@Injectable()
export class UpdatesStreamService {
  private streams = new Map<string, Subject<BotUpdateResponse>>();

  stream(botId: string): Observable<{ data: unknown }> {
    let subject = this.streams.get(botId);
    if (!subject) {
      subject = new Subject<BotUpdateResponse>();
      this.streams.set(botId, subject);
    }

    return subject.asObservable().pipe(map((data) => ({ data })));
  }

  emit(botId: string, update: BotUpdateResponse): void {
    let subject = this.streams.get(botId);
    if (!subject) {
      subject = new Subject<BotUpdateResponse>();
      this.streams.set(botId, subject);
    }

    // Lightweight debug log to trace SSE emissions
    // eslint-disable-next-line no-console
    console.debug(`[SSE] emit bot=${botId} update=${update.updateId}`);

    subject.next(update);
  }
}
