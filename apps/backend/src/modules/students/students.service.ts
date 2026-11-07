import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import type { StudentProfile, DashboardData } from '@edupilot/types';
import { profileSchema } from '@edupilot/validators';
import { DatabaseService } from '../../database/database.service';
import type { StudentIdentity } from '../../common/http/request';

type ProfileRow = Pick<
  StudentProfile,
  'university_id' | 'programme_id' | 'study_level' | 'career_goal' | 'onboarding_completed'
> & {
  profiles: { full_name: string };
};
@Injectable()
export class StudentsService {
  constructor(private db: DatabaseService) {}
  async profile(student: StudentIdentity): Promise<StudentProfile> {
    const rows = await this.db
      .forStudent(student)
      .request<ProfileRow[]>(
        'student_profiles?student_id=eq.' +
          student.id +
          '&select=university_id,programme_id,study_level,career_goal,onboarding_completed,profiles(full_name)',
      );
    const row = rows[0];
    if (!row) throw new NotFoundException('Student profile not found.');
    return {
      id: student.id,
      full_name: row.profiles.full_name,
      university_id: row.university_id,
      programme_id: row.programme_id,
      study_level: row.study_level,
      career_goal: row.career_goal,
      onboarding_completed: row.onboarding_completed,
    };
  }
  async save(student: StudentIdentity, data: z.infer<typeof profileSchema>, onboarding: boolean) {
    await this.db.forStudent(student).request('rpc/save_student_profile', 'POST', {
      p_full_name: data.full_name,
      p_university_id: data.university_id,
      p_programme_id: data.programme_id,
      p_study_level: data.study_level,
      p_career_goal: data.career_goal,
      p_complete_onboarding: onboarding,
    });
    return this.profile(student);
  }
  async dashboard(student: StudentIdentity): Promise<DashboardData> {
    const [profile, counts] = await Promise.all([
      this.profile(student),
      this.db
        .forStudent(student)
        .request<Omit<DashboardData, 'profile'>>('rpc/student_dashboard_counts', 'POST', {}),
    ]);
    return { profile, ...counts };
  }
}
