import { Injectable } from '@nestjs/common';
import type { CatalogueItem, Programme } from '@edupilot/types';
import { DatabaseService } from '../../database/database.service';
import type { StudentIdentity } from '../../common/http/request';
@Injectable()
export class CatalogueService {
  constructor(private db: DatabaseService) {}
  async list(student: StudentIdentity) {
    const client = this.db.forStudent(student);
    const [universities, rows] = await Promise.all([
      client.request<CatalogueItem[]>('universities?select=id,name&order=name'),
      client.request<
        (Omit<Programme, 'university_id'> & { departments: { university_id: string } })[]
      >('academic_programmes?select=id,name,department_id,departments(university_id)&order=name'),
    ]);
    return {
      universities,
      programmes: rows.map((p) => ({
        id: p.id,
        name: p.name,
        department_id: p.department_id,
        university_id: p.departments.university_id,
      })),
    };
  }
}
