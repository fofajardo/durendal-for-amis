// Types for Academic Career, Plan, Curriculum Checklist, and Honors
import type {
  CurriculumCourseItem,
  CurriculumStructureItem,
  CurriculumProgram,
  Curriculum,
  CurriculumsResponse,
  GradeEntry,
  StudentGradeTerm,
  StudentGradesPayload,
} from "./amis.js";

export type {
  CurriculumCourseItem,
  CurriculumStructureItem,
  CurriculumProgram,
  Curriculum,
  CurriculumsResponse,
  GradeEntry,
  StudentGradeTerm,
  StudentGradesPayload,
};

export interface FailedTake {
  courseId?: string | number;
  grade?: string;
  term?: string;
  termCode?: string | number;
  termName?: string;
}

export interface ChecklistCourseStandalone {
  isCompleted?: boolean;
  gradeUnits?: number;
  grade?: string;
  courseId?: number | string;
  termCode?: string | number;
  termName?: string;
  completedTitle?: string;
  completedWith?: string;
  isOutOfOrder?: boolean;
  outOfOrderReason?: string | null;
  failedTakes?: FailedTake[];
  isPlaceholder?: boolean;
  placeholderType?: string;
  slotIndex?: number;
  plannedCourseCode?: string;
  isPlannedOnly?: boolean;
  plannedGrade?: string;
  cc?: CurriculumCourseItem;
}

export interface ChecklistCourseGroup {
  groupId?: string | number;
  isCompleted?: boolean;
  title?: string;
  completedWith?: string | null;
  completedTitle?: string | null;
  grade?: string | null;
  plannedGrade?: string | null;
  plannedCourseId?: number | string | null;
  termCode?: string | number | null;
  termName?: string | null;
  isOutOfOrder?: boolean;
  outOfOrderReason?: string | null;
  completedCourseId?: number | null;
  gradeUnits?: number | null;
  courseId?: number | string | null;
  failedTakes?: FailedTake[];
  courses?: CurriculumCourseItem[];
}

export interface ChecklistTermGroup {
  year: string | number;
  sem: string | number;
  standalone: ChecklistCourseStandalone[];
  groups: Record<string, ChecklistCourseGroup>;
}

export interface CourseCatalogItem {
  code: string;
  title: string;
  units?: number | string;
  course_id?: number;
}
