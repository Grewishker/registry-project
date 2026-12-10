export interface DepartmentRoleBrief {
  department_id: number;
  department_name: string;
  department_code: string;
  role_code: "DEPT_HEAD" | "SECRETARY" | "STAFF";
  role_name: string;
  is_primary: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  staff_id: string;
  is_active: boolean;
  is_super_admin: boolean;
  department_roles: DepartmentRoleBrief[];
  created_at: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  parent_department: number | null;
  is_active: boolean;
  cabinet_count?: number;
  created_at: string;
}

export interface Category {
  id: number;
  cabinet: number;
  parent_category: number | null;
  name: string;
  code: string;
  is_starter: boolean;
  sub_categories: Category[];
  created_at: string;
}

export interface Cabinet {
  id: number;
  department: number;
  department_name: string;
  name: string;
  code: string;
  room_location: string;
  shelf_location: string;
  is_starter: boolean;
  categories: Category[];
  created_at: string;
}

export type FileStatus = "OPEN" | "IN_PROGRESS" | "PENDING_ACTION" | "CLOSED" | "ARCHIVED";

export interface FileRecord {
  id: number;
  file_number: string;
  title: string;
  department: number;
  department_name: string;
  cabinet: number;
  cabinet_name: string;
  category: number | null;
  category_name: string | null;
  status: FileStatus;
  drawer_location: string;
  is_confidential: boolean;
  opened_by: string | null;
  opened_by_name: string | null;
  opened_date: string;
  closed_date: string | null;
  correspondence_count: number;
  created_at: string;
  updated_at: string;
}

export interface FileMovement {
  id: number;
  file_record: number;
  file_number: string;
  from_user: string | null;
  from_user_name: string | null;
  to_user: string;
  to_user_name: string;
  reason: string;
  moved_at: string;
  returned_at: string | null;
}

export type CorrespondenceDirection = "INCOMING" | "OUTGOING";
export type CorrespondencePriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type CorrespondenceStatus = "PENDING" | "IN_PROGRESS" | "ACTIONED" | "FILED" | "ARCHIVED";

export interface Attachment {
  id: number;
  correspondence: number;
  file: string;
  thumbnail: string | null;
  file_type: "PDF" | "IMAGE";
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  version_number: number;
  is_primary: boolean;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  uploaded_at: string;
}

export interface StatusHistoryEntry {
  id: number;
  previous_status: string;
  new_status: string;
  comment: string;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export type LetterStyle = 'ADDRESSED' | 'CIRCULAR';

export interface Correspondence {
  id: number;
  file_record: number;
  file_number: string;
  direction: CorrespondenceDirection;
  reference_number: string;
  subject: string;
  sender_name: string;
  sender_organization: string;
  recipient_name: string;
  recipient_organization: string;
  letter_style: LetterStyle;
  recipient_address: string;
  through: string;
  salutation: string;
  closing_phrase: string;
  cc: string;
  date_on_letter: string | null;
  date_received: string | null;
  date_sent: string | null;
  due_date: string | null;
  received_by: string;
  signatory: string;
  signatory_title: string;
  priority: CorrespondencePriority;
  status: CorrespondenceStatus;
  is_overdue: boolean;
  assigned_to: string | null;
  assigned_to_name: string | null;
  description: string;
  template: number | null;
  tags: string[];
  attachments: Attachment[];
  status_history: StatusHistoryEntry[];
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface LetterTemplate {
  id: number;
  name: string;
  category: string;
  department: number | null;
  department_name: string | null;
  body_html: string;
  is_active: boolean;
  is_demo: boolean;
  placeholders: string[];
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: number;
  name: string;
  code: string;
  description: string;
  is_system: boolean;
  permissions: string[];
}

export interface Permission {
  id: number;
  code: string;
  description: string;
}

export interface UserDepartmentRole {
  id: number;
  user: string;
  user_name: string;
  user_email: string;
  department: number;
  department_name: string;
  role: number;
  role_name: string;
  role_code: string;
  is_primary: boolean;
  created_at: string;
}

export interface Notification {
  id: number;
  type: "ASSIGNMENT" | "OVERDUE" | "STATUS_CHANGE" | "INFO";
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor: string | null;
  actor_name: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  model_name: string;
  object_id: string;
  object_repr: string;
  ip_address: string | null;
  created_at: string;
}

export interface DashboardSummary {
  total_files: number;
  total_correspondence: number;
  pending_count: number;
  overdue_count: number;
  due_today_count: number;
  correspondence_by_status: Record<CorrespondenceStatus, number>;
  files_by_status: Record<FileStatus, number>;
  recently_assigned_to_me: Array<{
    id: number;
    reference_number: string;
    subject: string;
    status: CorrespondenceStatus;
    due_date: string | null;
  }>;
}

export interface Letterhead {
  id: number;
  name: string;
  department: number | null;
  department_name: string | null;
  header_image: string | null;
  footer_image: string | null;
  created_at: string;
}
