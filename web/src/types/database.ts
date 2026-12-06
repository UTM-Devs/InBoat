export type JobType = 'Internship' | 'Part-Time' | 'Full-Time' | 'Freelance';

export type ApplicationStatus =
  | 'Saved'
  | 'Applied'
  | 'Assessment'
  | 'Interview'
  | 'Offer'
  | 'Rejected';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  university: string | null;
  batch: string | null;
  github_url: string | null;
  created_at: string;
}

export interface Boat {
  id: string;
  name: string;
  description: string | null;
  invite_code: string;
  is_public: boolean;
  created_by: string;
  created_at: string;
}

export interface BoatMember {
  id: string;
  boat_id: string;
  user_id: string;
  role: 'captain' | 'crew';
  joined_at: string;
  profiles?: Profile;
}

export interface Opportunity {
  id: string;
  boat_id: string | null;
  posted_by: string;
  company_name: string;
  role_title: string;
  job_url: string;
  job_type: JobType;
  deadline: string | null;
  tags: string[];
  notes: string | null;
  is_public: boolean;
  created_at: string;
  profiles?: Profile;
  boats?: Boat;
  applications?: Application[];
  intel_comments?: IntelComment[];
}

export interface Application {
  id: string;
  opportunity_id: string;
  user_id: string;
  status: ApplicationStatus;
  is_status_public: boolean;
  cv_version_note: string | null;
  applied_at: string;
  profiles?: Profile;
  opportunities?: Opportunity;
}

export interface IntelComment {
  id: string;
  opportunity_id: string;
  user_id: string;
  content: string;
  is_anonymous: boolean;
  created_at: string;
  profiles?: Profile;
}