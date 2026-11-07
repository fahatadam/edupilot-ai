import { Injectable } from '@nestjs/common';
import type { Course } from '@edupilot/types';
import { DatabaseService } from '../../database/database.service';
import type { StudentIdentity } from '../../common/http/request';
@Injectable()
export class AcademyService {
  constructor(private db: DatabaseService) {}
  courses(student: StudentIdentity) {
    return this.db
      .forStudent(student)
      .request<Course[]>(
        'learning_courses?is_published=eq.true&select=id,title,description,skill_level&order=title',
      );
  }
  async enroll(student: StudentIdentity, id: string) {
    await this.db.forStudent(student).request('rpc/enroll_course', 'POST', { p_course_id: id });
    return { enrolled: true } as const;
  }
}
