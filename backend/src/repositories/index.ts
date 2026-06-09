import { BaseRepository } from "./baseRepository.js";

export const repos = {
  users: new BaseRepository("users", "user"),
  instructorProfiles: new BaseRepository("instructorProfiles", "ip"),
  categories: new BaseRepository("categories", "cat"),
  seminarTemplates: new BaseRepository("seminarTemplates", "sem"),
  seminarOfferings: new BaseRepository("seminarOfferings", "off"),
  offeringInstructors: new BaseRepository("offeringInstructors", "oi"),
  sessions: new BaseRepository("sessions", "ses"),
  enrollments: new BaseRepository("enrollments", "enr"),
  payments: new BaseRepository("payments", "pay"),
  coupons: new BaseRepository("coupons", "coupon"),
  couponRedemptions: new BaseRepository("couponRedemptions", "red"),
  sessionResources: new BaseRepository("sessionResources", "res"),
  sessionAttendance: new BaseRepository("sessionAttendance", "att"),
  certificates: new BaseRepository("certificates", "cert"),
  reviews: new BaseRepository("reviews", "rev"),
  sessionQuestions: new BaseRepository("sessionQuestions", "q"),
  sessionAnswers: new BaseRepository("sessionAnswers", "ans"),
};
