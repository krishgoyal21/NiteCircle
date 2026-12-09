export type UserRole = "member" | "host" | "venue_partner" | "admin";

export interface PublicUser {
  id: number;
  public_id: string;
  full_name: string;
  bio: string;
  city_area: string;
  avatar_url: string;
  interests: string[];
  role: UserRole;
  is_verified: boolean;
  verification_badge: string;
  is_demo_data: boolean;
}

export interface AuthUser extends PublicUser {
  email: string;
  phone: string;
  date_of_birth: string | null;
  gender: string;
  preferences: Record<string, any>;
  otp_verified: boolean;
  terms_accepted: boolean;
  privacy_accepted: boolean;
  account_status: string;
  privacy_settings: Record<string, boolean>;
  verification_status: string;
  liveness_passed: boolean;
  payment_status: string;
  is_eligible_member: boolean;
  created_at: string;
}

export interface Plan {
  id: number;
  public_id: string;
  host_id: number;
  host: PublicUser | null;
  title: string;
  activity_type: string;
  description: string;
  event_date: string;
  start_time: string;
  meeting_area: string;
  desired_capacity: number;
  current_member_count: number;
  pending_request_count: number;
  member_preferences: Record<string, any>;
  joining_method: "open" | "host_approval";
  visibility: "public" | "verified_only";
  status: string;
  milestone_achieved: boolean;
  milestone_achieved_at: string | null;
  my_membership_status: string | null;
  is_host: boolean;
  is_demo_data: boolean;
  created_at: string;
}

export interface Offer {
  id: number;
  venue_id: number;
  title: string;
  description: string;
  offer_type: string;
  discount_pct: number | null;
  complimentary_item: string | null;
  min_spend_inr: number;
  min_group_size: number;
  valid_from: string;
  valid_until: string;
  blackout_dates: string[];
  exclusions: string;
  is_active: boolean;
  is_verified_partner_offer: boolean;
}

export interface Venue {
  id: number;
  partner_user_id: number | null;
  name: string;
  slug: string;
  area: string;
  address: string;
  description: string;
  gallery_urls: string[];
  ambience_tags: string[];
  activity_tags: string[];
  operating_hours: Record<string, string>;
  hours_verified: boolean;
  last_hours_verified_at: string | null;
  last_entry_time: string | null;
  entry_cover_info: string;
  price_band: string;
  group_suitability: string;
  contact_phone: string;
  booking_url: string;
  partner_status: "general_info" | "pending_partner" | "verified_partner" | "suspended";
  listing_category: string;
  is_late_night: boolean;
  active_offers: Offer[];
  all_offers: Offer[];
  agreement: any;
  is_demo_data: boolean;
}
