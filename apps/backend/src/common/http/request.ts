import type { Request } from 'express';
export interface StudentIdentity {
  id: string;
  token: string;
  role: 'student' | 'institutional' | 'admin';
}
export interface AppRequest extends Request {
  student: StudentIdentity;
  requestId: string;
}
