import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { portfolioSchema } from '@edupilot/validators';
import type { PortfolioItem } from '@edupilot/types';
import { DatabaseService } from '../../database/database.service';
import type { StudentIdentity } from '../../common/http/request';
@Injectable()
export class PortfolioService {
  constructor(private db: DatabaseService) {}
  list(s: StudentIdentity) {
    return this.db
      .forStudent(s)
      .request<PortfolioItem[]>(
        'portfolio_items?student_id=eq.' +
          s.id +
          '&select=id,title,description,project_url,visibility,created_at&order=created_at.desc',
      );
  }
  async create(s: StudentIdentity, data: z.infer<typeof portfolioSchema>) {
    const rows = await this.db
      .forStudent(s)
      .request<PortfolioItem[]>(
        'portfolio_items?select=id,title,description,project_url,visibility,created_at',
        'POST',
        { ...data, student_id: s.id },
      );
    return rows[0];
  }
  async remove(s: StudentIdentity, id: string) {
    const rows = await this.db
      .forStudent(s)
      .request<{ id: string }[]>(
        'portfolio_items?id=eq.' + id + '&student_id=eq.' + s.id,
        'DELETE',
      );
    if (!rows.length) throw new NotFoundException('Portfolio item not found.');
    return { deleted: true } as const;
  }
}
