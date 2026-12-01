export interface Lead {
  id: number;
  company_name: string;
  industry: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  employee_count: string | null;
  location: string | null;
  description: string | null;
  technology_stack: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface LeadCreate {
  company_name: string;
  industry: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  website?: string;
  employee_count?: string;
  location?: string;
  description?: string;
  technology_stack?: string;
  status?: string;
}

export interface CompanyAnalysis {
  id: number;
  lead_id: number;
  company_overview: string;
  business_needs: string;
  opportunities: string;
  industry_analysis: string;
  qualification_score: number;
  recommended_action: string;
  generated_at: string;
}

export interface LeadScore {
  id: number;
  lead_id: number;
  company_growth: number;
  industry_match: number;
  technology_alignment: number;
  business_need: number;
  engagement_level: number;
  total_score: number;
  priority: string;
  conversation_probability: number | null;
  probability_source: string | null;
  created_at: string;
}

export interface OutreachEmail {
  id: number;
  lead_id: number;
  recipient: string;
  subject: string;
  body: string;
  tone: string;
  created_at: string;
}

export interface OutreachRecommendation {
  id: number;
  lead_id: number;
  channel: string;
  follow_up_timing: string;
  strategy: string;
  next_action: string;
  created_at: string;
}
