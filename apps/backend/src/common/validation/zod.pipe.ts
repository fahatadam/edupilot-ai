import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
export class ZodPipe implements PipeTransform {
  constructor(private schema: ZodType) {}
  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) throw new BadRequestException('Check your request fields.');
    return result.data;
  }
}
