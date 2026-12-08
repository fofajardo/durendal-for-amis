// TypeScript type definitions for AMIS API responses, entities, and storage models

export interface User {
  id: string;
  sais_id?: number | string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  formatted_name?: string;
  email?: string;
  type?: string;
}

export interface AuthUserInfo {
  user: User;
  token?: string;
  permissions?: string[];
  roles?: string[];
}

export interface StudentInfo {
  campus_id: string;
  sais_id?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  academic_program_id?: string;
  program_title?: string;
  college?: string;
  status?: string;
}

export interface EnlistmentInfoResponse {
  student: StudentInfo;
  enlistments?: StudentEnlistment[];
}

export interface AcademicTerm {
  term_id: number | string;
  ay: string;
  term: string;
  term_type?: string | null;
  start_date?: string;
  end_date?: string;
}

export type StudentTermItem = AcademicTerm;

export interface ActiveTermResponse {
  active_term?: AcademicTerm;
}

export interface StudentTermsResponse {
  terms?: AcademicTerm[];
  student_terms?: AcademicTerm[];
}

export interface Course {
  [key: string]: unknown;
  id?: number;
  course_id?: number;
  sais_course_id?: number;
  course_code: string;
  course_code_title?: string;
  title?: string;
  description?: string;
  units?: number | string;
  credit?: number | string;
  type?: string;
  contact_hours?: string | number;
  subject?: string;
  course_number?: string;
  acad_org?: string;
  acad_group?: string;
  career?: string;
  sem_offered?: string;
  requisites?: Array<{
    req_id?: number;
    course_id?: number;
    req_courses?: string;
    req_type?: string;
  }>;
}

export interface ClassDate {
  [key: string]: unknown;
  id?: number;
  class_id?: number;
  date?: string;
  mon?: boolean;
  tue?: boolean;
  wed?: boolean;
  thu?: boolean;
  fri?: boolean;
  sat?: boolean;
  start_time?: string;
  end_time?: string;
}

export interface FacultyAssignment {
  id?: number;
  class_id?: number;
  faculty_id?: number;
  type?: "Primary" | "Secondary" | string;
  status?: string;
  faculty?: {
    faculty_id?: number;
    user_id?: string;
    sais_id?: number;
    user?: User;
  };
}

export interface EnlistedClassDetail {
  [key: string]: unknown;
  id: number;
  course_id: number;
  term_id: number | string;
  parent_class_id?: number | null;
  type: string;
  section: string;
  date?: string;
  mon?: boolean;
  tue?: boolean;
  wed?: boolean;
  thu?: boolean;
  fri?: boolean;
  sat?: boolean;
  start_time?: string;
  end_time?: string;
  credit?: string | number;
  hours?: string | number;
  facility_id?: string;
  max_class_size?: number;
  active_class_size?: number;
  course?: Course;
  parent?: EnlistedClassDetail | null;
  faculties?: FacultyAssignment[];
  class_dates?: ClassDate[];
}

export interface StudentEnlistmentClass {
  [key: string]: unknown;
  id: number;
  student_enlistment_id?: number;
  class_id: number;
  term_id?: number | string;
  status?: string;
  linked?: number;
  class: EnlistedClassDetail;
}

export interface StudentEnlistment {
  id: number;
  term_id: number | string;
  student_id?: string;
  status?: string;
  student_enlistment_classes: StudentEnlistmentClass[];
}

export interface EnlistedClassesResponse {
  enlistments: StudentEnlistment[];
}

export interface FacultyClassItem {
  course_code: string;
  parent_class_id?: number | null;
  section: string;
  faculty_user_id?: string;
  class_id: number;
  course_id: number;
  class_term_id: number;
  classes_type?: string;
  date?: string;
  credit?: string | number;
  hours?: string | number;
  tm_id?: number;
  remaining_slots?: string;
  class_date?: string;
  mon?: boolean;
  tue?: boolean;
  wed?: boolean;
  thu?: boolean;
  fri?: boolean;
  sat?: boolean;
  start_time?: string;
  end_time?: string;
  facility_id?: string;
  class_status?: string;
  max_class_size?: number;
  active_class_size?: number;
  activity?: string;
  class_nbr?: number | null;
  acad_org?: string;
  acad_group?: string;
  enrolled?: number;
  prerog_count?: number | null;
  reserved_count?: number;
  cfic_id?: number;
  is_grade_posted?: boolean;
}

export interface FacultyClassesResponse {
  classes: FacultyClassItem[];
}

export interface GradeEntry {
  id?: number;
  sais_id?: number | string;
  campus_id?: string;
  term?: string | number;
  course_id?: number;
  course_code?: string;
  section?: string;
  unit_taken?: string | number;
  grade?: string;
  grade_raw?: number | string;
  grade_type?: string;
  college?: string;
  status?: string;
  remarks?: string;
  units?: number | string;
  termName?: string;
  grade_term?: {
    term_id?: string;
    ay?: string;
    term?: string;
  };
  course?: Course;
}

export interface StudentGradeTerm {
  term?: string;
  ay?: string;
  message?: string;
  gwa?: number | string;
  values?: GradeEntry[];
}

export interface StudentGradesPayload {
  student_grades?: Record<string, StudentGradeTerm>;
}

export interface CurriculumCourseItem {
  id?: number;
  curriculum_id?: number;
  course_id?: number;
  course_type?: string;
  sub_type?: string;
  year?: string | number;
  sem?: string | number;
  group_id?: number | null;
  description?: string;
  units?: string | number;
  course?: Course;
}

export interface CurriculumStructureItem {
  id?: number;
  curriculum_id?: number;
  year?: string | number;
  sem?: string | number;
  ge_elective_count?: number;
  elective_count?: number;
  major_count?: number;
  specialized_count?: number;
}

export interface CurriculumProgram {
  program_id?: number;
  title?: string;
  acronym?: string;
  college?: string;
}

export interface Curriculum {
  curriculum_id: number;
  code: string;
  name: string;
  program_id?: number;
  type?: string;
  status?: string;
  acad_org?: string;
  acad_group?: string;
  is_visible?: boolean | string;
  course_work_guide?: string;
  approved_by?: string;
  date_approved?: string;
  program?: CurriculumProgram;
  curriculum_courses?: CurriculumCourseItem[];
  curriculum_structures?: CurriculumStructureItem[];
}

export interface CurriculumsResponse {
  curriculums?: {
    data?: Curriculum[];
    total?: number;
    current_page?: number;
    per_page?: number;
    last_page?: number;
  };
}

export interface ParsedTimetableSlot {
  courseCode: string;
  courseTitle: string;
  section: string;
  type: string;
  room: string;
  facultyName: string;
  day: string;
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
  color: { hex: string };
}
