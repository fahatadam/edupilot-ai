import { Injectable, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StudentIdentity } from '../common/http/request';
export interface DatabaseClient {
  request<T>(path: string, method?: string, body?: unknown): Promise<T>;
}
@Injectable()
export class DatabaseService {
  constructor(private config: ConfigService) {}
  forStudent(student: StudentIdentity): DatabaseClient {
    return this.client(student.token, this.config.get<string>('SUPABASE_ANON_KEY'));
  }
  forAiWrites(): DatabaseClient {
    const secret = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!secret)
      throw new ServiceUnavailableException('AI conversation storage is not configured.');
    return this.client(secret, secret);
  }
  private client(token: string, apiKey: string | undefined): DatabaseClient {
    const url = this.config.get<string>('SUPABASE_URL');
    return {
      request: async <T>(path: string, method = 'GET', body?: unknown): Promise<T> => {
        if (!url || !apiKey)
          throw new ServiceUnavailableException('Student storage is not configured.');
        let response: Response;
        try {
          response = await fetch(url + '/rest/v1/' + path, {
            method,
            headers: {
              apikey: apiKey,
              Authorization: 'Bearer ' + token,
              'Content-Type': 'application/json',
              Prefer: 'return=representation',
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(10000),
          });
        } catch {
          throw new ServiceUnavailableException('Student storage is temporarily unavailable.');
        }
        if (!response.ok) {
          if ([400, 409].includes(response.status))
            throw new BadRequestException(
              'The record could not be saved. Check related fields and try again.',
            );
          throw new ServiceUnavailableException('Student storage is temporarily unavailable.');
        }
        if (response.status === 204) return null as T;
        return (await response.json()) as T;
      },
    };
  }
}
