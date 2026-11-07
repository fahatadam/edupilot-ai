import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { StudentIdentity } from '../../common/http/request';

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
    if (!url) throw new ServiceUnavailableException('Authentication is not configured.');
    this.jwks ??= createRemoteJWKSet(new URL(url + '/auth/v1/.well-known/jwks.json'), {
      timeoutDuration: 5000,
      cooldownDuration: 30000,
    });
    const issuer = this.config.get<string>('SUPABASE_JWT_ISSUER') ?? url + '/auth/v1';
    return verifySupabaseToken(token, this.jwks, issuer);
  }
}
