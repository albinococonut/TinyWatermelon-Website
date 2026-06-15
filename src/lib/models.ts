// Domain models — shaped for direct mapping to Prisma later.
// Keeping fields plain (string IDs, ISO dates) so JSON-round-tripping just works.

export type Discipline =
  | "OT" // Occupational Therapy
  | "SLP" // Speech-Language Pathology
  | "PT" // Physical Therapy
  | "MT" // Music Therapy
  | "ABA"; // Applied Behavior Analysis (rates only — no seeded therapists)

export const DisciplineLabel: Record<Discipline, string> = {
  OT: "Occupational Therapy",
  SLP: "Speech-Language",
  PT: "Physical Therapy",
  MT: "Music Therapy",
  ABA: "ABA Therapy",
};

// Per-discipline gross profit per hour. Editable in Settings.
export type RateMap = Record<Discipline, number>;

// ─── Billing types ────────────────────────────────────────────────────────────
// Admins can define these per-organization. We ship three defaults.
export const DEFAULT_BILLING_TYPES = [
  { id: "private_pay",        label: "Private Pay" },
  { id: "private_pay_travel", label: "Private Pay with Travel" },
  { id: "sdrc",               label: "San Diego Regional Center" },
] as const;

export type BillingTypeId = typeof DEFAULT_BILLING_TYPES[number]["id"];

export interface BillingType {
  id: string;        // slug
  label: string;
  createdAt: string;
}

// Optional per-family billing rate override (e.g. negotiated private-pay rate).
// When null, org-level GP$/hr rates apply.
export interface FamilyBilling {
  billingTypeId: string;
  customRatePerHour?: number; // if set, overrides the org rate for this family
}

export const DEFAULT_RATES: RateMap = {
  OT: 185,
  PT: 200,
  SLP: 175,
  ABA: 120,
  MT: 140,
};

export type LocationType = "school" | "home" | "other";

export interface Address {
  label: string; // human-friendly
  street: string;
  city: string;
  state: string;
  zip: string;
  // pre-geocoded lat/lng for mocked commute math
  lat: number;
  lng: number;
  neighborhood?: string;
}

export interface AvailabilityWindow {
  // 0 = Sunday … 6 = Saturday (matches Date#getDay)
  dayOfWeek: number;
  startMinutes: number; // minutes from midnight
  endMinutes: number;
}

export interface Therapist {
  id: string;
  name: string;
  credentials: string; // "MS, OTR/L"
  title: string; // "Occupational Therapist"
  discipline: Discipline;
  bilingual?: boolean;
  startAddress: Address; // default daily start — school for Includ(Ed)
  bufferMinutes: number; // required between back-to-back sessions
  weeklyTargetHours: number;
  avatarHue: number; // 0-360 for deterministic avatar color
}

export interface Child {
  id: string;
  firstName: string;
  lastName: string;
  ageYears: number;
  parentName: string;
  parentPhone: string;
  homeAddress: Address;
  preferredLocation: LocationType;
  otherAddress?: Address; // if preferredLocation === "other"
  parentAvailability: AvailabilityWindow[];
  travelNotes?: string;
  // Per-discipline monthly authorization bucket (hours per calendar month).
  // Resets at the start of each month. Default is 5h of OT/PT/SLP per kid;
  // some kids get more (10) and some only have 1-2 disciplines authorized.
  // Example: { OT: 5, SLP: 5 } means 5h of each per month.
  monthlyAuthHours: Partial<Record<Discipline, number>>;
  // Derived from monthlyAuthHours keys for convenience; kept on the model
  // so the matching engine doesn't have to recompute it for every candidate.
  disciplinesAuthorized: Discipline[];
}

export type AppointmentStatus =
  | "scheduled"
  | "completed"
  | "cancelled_family"
  | "cancelled_therapist"
  | "open_slot" // therapist-cancellation that's now in marketplace
  | "makeup_pending" // family makeup needed; child has no slot yet
  | "filled_makeup"; // filled from marketplace

export type CancellationReason =
  | "child_sick"
  | "therapist_out"
  | "school_conflict"
  | "family_travel"
  | "parent_forgot"
  | "weather"
  | "insurance_auth_delay";

export const CancellationReasonLabel: Record<CancellationReason, string> = {
  child_sick: "Child sick",
  therapist_out: "Provider out",
  school_conflict: "School conflict",
  family_travel: "Family travel",
  parent_forgot: "Parent forgot",
  weather: "Weather",
  insurance_auth_delay: "Authorization delay",
};

export interface Appointment {
  id: string;
  childId: string | null; // null while in marketplace as an open slot
  therapistId: string;
  discipline: Discipline;
  start: string; // ISO datetime
  end: string; // ISO datetime
  locationType: LocationType;
  address: Address;
  status: AppointmentStatus;
  cancellationReason?: CancellationReason;
  cancelledAt?: string;
  cancelledBy?: "family" | "therapist" | "system";
  // makeup linkage
  replacesAppointmentId?: string; // when a session fills a prior cancellation
  filledByAppointmentId?: string; // when a cancellation has been recovered
  notes?: string;
}

export interface MakeupCandidate {
  childId: string;
  reason: string;
  // ranking signal: hours expiring soon, lower travel, etc.
  score: number;
  driveMinutes: number;
  driveMiles: number;
  withinAvailability: boolean;
  warnings: string[];
}

export type MessageDirection = "outbound" | "inbound";
export interface SmsMessage {
  id: string;
  threadId: string;
  direction: MessageDirection;
  body: string;
  sentAt: string;
  relatedAppointmentId?: string;
}

export interface SmsThread {
  id: string;
  childId: string;
  topic: string; // "Makeup for Tuesday OT"
  status: "awaiting_reply" | "accepted" | "declined" | "resolved";
  lastUpdatedAt: string;
  messages: SmsMessage[];
}

export interface RecoveredRevenueEvent {
  id: string;
  appointmentId: string; // the makeup appointment
  childId: string;
  therapistId: string;
  amount: number; // USD — snapshot at time of recovery
  occurredAt: string;
}

// Revenue that's permanently gone — e.g. an authorization expired
// before the cancelled session could be made up.
export interface LostRevenueEvent {
  id: string;
  childId: string;
  discipline: Discipline;
  hours: number; // lost hours
  reason: "auth_expired" | "no_match_found" | "family_dropped";
  occurredAt: string;
}

// Smart Blast — a mass-text dispatch tied to a single open slot.
// First family to reply YES (or with a numbered option) claims the slot;
// every other recipient gets a "filled" notification automatically.
export interface SmartBlast {
  id: string;
  slotId: string; // the open_slot appointment
  therapistId: string;
  discipline: Discipline;
  sentAt: string;
  mode: "standard" | "last_minute";
  // Snapshot of who we reached
  recipients: Array<{
    childId: string;
    parentPhone: string;
    threadId: string;
    status: "sent" | "claimed" | "missed_out" | "declined";
  }>;
  status: "live" | "claimed" | "expired";
  claimedByChildId?: string;
  claimedAt?: string;
}

// Configurable Smart Blast settings — admin tunable.
export interface SmartBlastSettings {
  enabled: boolean;
  // How quickly we send the blast after a slot opens, in minutes.
  delayAfterCancellationMin: number;
  // Lead time before appt that triggers Last-Minute Fill mode (broader matching).
  lastMinuteFillTriggerHoursBefore: number;
  // Max recipients per blast — prevents spamming the whole roster.
  maxRecipientsPerBlast: number;
}

export const DEFAULT_SMART_BLAST_SETTINGS: SmartBlastSettings = {
  enabled: true,
  delayAfterCancellationMin: 5,
  lastMinuteFillTriggerHoursBefore: 3,
  maxRecipientsPerBlast: 8,
};
