import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
@Injectable()
export class StudentThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(request: Record<string, unknown>): Promise<string> {
    const student = request.student;
    if (
      student &&
      typeof student === 'object' &&
      'id' in student &&
      typeof student.id === 'string'
    ) {
      return 'student:' + student.id;
    }
    return typeof request.ip === 'string' ? request.ip : 'anonymous';
  }
}
