import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { StudentIdentity } from '../../common/http/request';

/** A signed JWT alone does not prove email confirmation when a project is misconfigured. */
export async function verifyConfirmedEmail(
  token: string,
  studentId: string,
  url: string,
  anonKey: string,
) {
  let response: Response;
  try {
    response = await fetch(url + '/auth/v1/user', {
      headers: { Authorization: 'Bearer ' + token, apikey: anonKey },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new ServiceUnavailableException('Account verification is temporarily unavailable.');
  }
  if (response.status === 401 || response.status === 403)
    throw new UnauthorizedException('Your session is invalid or expired.');
  if (!response.ok)
    throw new ServiceUnavailableException('Account verification is temporarily unavailable.');
  const parsed = z
    .object({ id: z.uuid(), email_confirmed_at: z.iso.datetime({ offset: true }) })
    .safeParse(await response.json().catch(() => null));
  if (!parsed.success || parsed.data.id !== studentId)
    throw new UnauthorizedException('Verify your email address before continuing.');
}

export async function verifySupabaseToken(
  token: string,
  key: JWTVerifyGetKey,
  issuer: string,
): Promise<StudentIdentity> {
  try {
    const { payload } = await jwtVerify(token, key, {
      issuer,
      audience: 'authenticated',
      algorithms: ['RS256', 'ES256'],
      clockTolerance: 5,
    });
    if (
      !z.uuid().safeParse(payload.sub).success ||
      payload.role !== 'authenticated' ||
      !payload.exp
    ) {
      throw new Error('Invalid identity claims');
    }
    const metadata = payload.app_metadata;
    const role =
      metadata && typeof metadata === 'object' && 'role' in metadata ? metadata.role : 'student';
    if (!['student', 'institutional', 'admin'].includes(String(role)))
      throw new Error('Invalid role');
    return { id: payload.sub!, token, role: role as StudentIdentity['role'] };
  } catch {
    throw new UnauthorizedException('Your session is invalid or expired.');
  }
}

@Injectable()
export class TokenVerifier {
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
  constructor(private config: ConfigService) {}
  async verify(token: string): Promise<StudentIdentity> {
    const url = this.config.get<string>('SUPABASE_URL');
    const anonKey = this.config.get<string>('SUPABASE_ANON_KEY');
    if (!url || !anonKey)
      throw new ServiceUnavailableException('Authentication is not configured.');
    this.jwks ??= createRemoteJWKSet(new URL(url + '/auth/v1/.well-known/jwks.json'), {
      timeoutDuration: 5000,
      cooldownDuration: 30000,
    });
    const issuer = this.config.get<string>('SUPABASE_JWT_ISSUER') ?? url + '/auth/v1';
    const student = await verifySupabaseToken(token, this.jwks, issuer);
    await verifyConfirmedEmail(token, student.id, url, anonKey);
    return student;
  }
}
