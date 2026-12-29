export type UserRole = "member" | "host" | "venue_partner" | "admin";

export interface NightlifePreferences {
  music_genres?: string[];
  venue_types?: string[];
  budget_per_night_inr?: number;
  preferred_group_size?: string;
  social_style?: string;
  availability?: string;
  preferred_areas?: string[];
}

export interface MatchInfo {
  score_pct: number;
  explanation: string;
  access_eligible?: boolean;
  is_trust_score?: boolean;
  disclaimer?: string;
  breakdown?: Record<string, number>;
}

export interface ProfileCompletionItem {
  key: string;
  label: string;
  weight: number;
  completed: boolean;
}

export interface ProfileCompletion {
  percentage: number;
  is_complete: boolean;
  greeting: string;
  photo_count: number;
  items: ProfileCompletionItem[];
}

export interface PublicUser {
  id: number;
  public_id: string;
  full_name: string;
  age?: number | null;
  bio: string;
  city_area: string;
  avatar_url: string;
  profile_photos?: string[];
  interests: string[];
  nightlife_preferences?: NightlifePreferences;
  role: UserRole;
  is_verified: boolean;
  verification_badge: string;
  is_demo_data: boolean;
  match?: MatchInfo;
}

export interface AuthUser extends PublicUser {
  username?: string | null;
  email: string;
  phone: string;
  date_of_birth: string | null;
  gender: string;
  preferences: Record<string, any>;
  profile_photos?: string[];
  profile_completion?: ProfileCompletion;
  nightlife_preferences: NightlifePreferences;
  notification_settings: Record<string, boolean>;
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
  venue_id?: number | null;
  venue_name?: string | null;
  title: string;
  activity_type: string;
  description: string;
  cover_image_url?: string;
  event_date: string;
  start_time: string;
  meeting_area: string;
  budget_per_person_inr: number;
  desired_capacity: number;
  current_member_count: number;
  available_seats?: number;
  pending_request_count: number;
  music_preferences: string[];
  group_rules: string;
  access_preference: "mixed" | "women_only" | "men_only";
  member_preferences: Record<string, any>;
  joining_method: "open" | "host_approval";
  visibility: "public" | "verified_only" | "private";
  status: string;
  is_closed?: boolean;
  milestone_achieved: boolean;
  milestone_achieved_at: string | null;
  my_membership_status: string | null;
  is_host: boolean;
  is_demo_data: boolean;
  created_at: string;
  match?: MatchInfo;
}

export interface GroupPollOption {
  id: number;
  poll_id: number;
  label: string;
  venue_id?: number | null;
  vote_count: number;
  percentage: number;
}

export interface GroupPoll {
  id: number;
  chat_id: number;
  plan_id: number;
  created_by: number;
  creator_name: string | null;
  question: string;
  poll_type: "general" | "venue_vote" | "time_vote";
  is_closed: boolean;
  total_votes: number;
  my_option_id: number | null;
  options: GroupPollOption[];
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  plan_id: number;
  user_id: number;
  user: PublicUser | null;
  status: "going" | "maybe" | "not_going";
  note: string;
  updated_at: string;
}

export interface Offer {
  id: number;
  venue_id: number;
  venue_name?: string;
  venue_area?: string;
  venue_category?: string;
  venue_image?: string;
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

export interface VenueReview {
  id: number;
  venue_id: number;
  user_id: number;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  visit_verified: boolean;
  created_at: string;
}

export interface Venue {
  id: number;
  partner_user_id: number | null;
  name: string;
  slug: string;
  area: string;
  address: string;
  category: string;
  description: string;
  gallery_urls: string[];
  ambience_tags: string[];
  activity_tags: string[];
  music_genres: string[];
  operating_hours: Record<string, string>;
  hours_verified: boolean;
  last_hours_verified_at: string | null;
  last_entry_time: string | null;
  age_restriction?: string;
  dress_code?: string;
  entry_cover_info: string;
  price_band: string;
  group_suitability: string;
  contact_phone: string;
  booking_url: string;
  map_lat?: number | null;
  map_lng?: number | null;
  map_url?: string;
  partner_status: "general_info" | "pending_partner" | "verified_partner" | "suspended";
  listing_category: string;
  is_late_night: boolean;
  is_saved?: boolean;
  active_offers: Offer[];
  all_offers: Offer[];
  agreement: any;
  avg_rating?: number | null;
  review_count?: number;
  reviews?: VenueReview[];
  is_demo_data: boolean;
}
