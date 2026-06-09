export type Role = "learner" | "instructor" | "admin";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type OfferingStatus = "draft" | "published" | "cancelled" | "completed";
export type EnrollmentStatus = "pending" | "confirmed" | "cancelled" | "completed";
export type PaymentStatus = "pending" | "successful" | "failed";
export type AttendanceStatus = "present" | "absent" | "late";
export type QuestionStatus = "open" | "answered" | "closed";
export type ResourceType = "pdf" | "slides" | "link" | "assignment" | "recording";

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  password: string;
  role: Role;
  createdAt: string;
  isActive: boolean;
}

export interface InstructorProfile {
  id: string;
  userId: string;
  bio: string;
  expertise: string[];
  title: string;
  rating: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
}

export interface SeminarTemplate {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  language: string;
  estimatedDurationHours: number;
  certificateEligible: boolean;
  isActive: boolean;
}

export interface SeminarOffering {
  id: string;
  seminarTemplateId: string;
  title: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  capacity: number;
  price: number;
  status: OfferingStatus;
  locationType: "online" | "hybrid" | "in-person";
}

export interface OfferingInstructor {
  id: string;
  offeringId: string;
  instructorProfileId: string;
  roleTitle: string;
}

export interface Session {
  id: string;
  offeringId: string;
  title: string;
  description: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  meetingLink: string;
  recordingLink?: string;
}

export interface Enrollment {
  id: string;
  learnerId: string;
  offeringId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt?: string;
  couponRedemptionId?: string;
  finalPrice: number;
  paymentStatus: "not_required" | "pending" | "paid" | "failed";
  certificateEligible: boolean;
}

export interface Payment {
  id: string;
  enrollmentId: string;
  amount: number;
  method: "card" | "cash" | "wallet" | "free";
  status: PaymentStatus;
  transactionRef: string;
  paidAt?: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  active: boolean;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  usedCount: number;
}

export interface CouponRedemption {
  id: string;
  couponId: string;
  enrollmentId: string;
  learnerId: string;
  discountAmount: number;
  redeemedAt: string;
}

export interface SessionResource {
  id: string;
  sessionId: string;
  title: string;
  type: ResourceType;
  url: string;
}

export interface SessionAttendance {
  id: string;
  sessionId: string;
  enrollmentId: string;
  status: AttendanceStatus;
  markedByUserId: string;
  markedAt: string;
}

export interface Certificate {
  id: string;
  enrollmentId: string;
  learnerId: string;
  certificateCode: string;
  issuedAt: string;
}

export interface Review {
  id: string;
  enrollmentId: string;
  offeringId: string;
  learnerId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface SessionQuestion {
  id: string;
  sessionId: string;
  enrollmentId: string;
  learnerId: string;
  title: string;
  body: string;
  status: QuestionStatus;
  createdAt: string;
}

export interface SessionAnswer {
  id: string;
  questionId: string;
  instructorUserId: string;
  body: string;
  createdAt: string;
}

export interface MockDatabaseShape {
  users: UserAccount[];
  instructorProfiles: InstructorProfile[];
  categories: Category[];
  seminarTemplates: SeminarTemplate[];
  seminarOfferings: SeminarOffering[];
  offeringInstructors: OfferingInstructor[];
  sessions: Session[];
  enrollments: Enrollment[];
  payments: Payment[];
  coupons: Coupon[];
  couponRedemptions: CouponRedemption[];
  sessionResources: SessionResource[];
  sessionAttendance: SessionAttendance[];
  certificates: Certificate[];
  reviews: Review[];
  sessionQuestions: SessionQuestion[];
  sessionAnswers: SessionAnswer[];
}

export type TableName = keyof MockDatabaseShape;

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
}
