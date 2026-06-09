import { createToken } from "../middleware/auth.js";
import type {
  AttendanceStatus,
  EnrollmentStatus,
  OfferingStatus,
  PaymentStatus,
  QuestionStatus,
  Role,
  SeminarOffering,
} from "../models/types.js";
import { repos } from "../repositories/index.js";
import { ApiError, publicUser, requireString, todayIso, toNumber } from "../utils/http.js";

function assertAdmin(user?: { role: Role }) {
  if (user?.role !== "admin") throw new ApiError("Admin access required", 403);
}

function assertInstructorOrAdmin(user?: { role: Role }) {
  if (!user || (user.role !== "instructor" && user.role !== "admin")) {
    throw new ApiError("Instructor or admin access required", 403);
  }
}

function hasOfferingAssignment(instructorUserId: string, offeringId: string) {
  const profile = repos.instructorProfiles.findOne((row) => row.userId === instructorUserId);
  if (!profile) return false;
  return Boolean(
    repos.offeringInstructors.findOne(
      (row) => row.instructorProfileId === profile.id && row.offeringId === offeringId,
    ),
  );
}

function templateDetails(templateId: string) {
  const template = repos.seminarTemplates.findById(templateId);
  if (!template) return null;
  return {
    ...template,
    category: repos.categories.findById(template.categoryId),
    offerings: repos.seminarOfferings.findMany((offering) => offering.seminarTemplateId === template.id),
  };
}

function offeringDetails(offeringId: string) {
  const offering = repos.seminarOfferings.findById(offeringId);
  if (!offering) return null;
  const template = repos.seminarTemplates.findById(offering.seminarTemplateId);
  const instructorLinks = repos.offeringInstructors.findMany((row) => row.offeringId === offering.id);
  const instructors = instructorLinks
    .map((link) => {
      const profile = repos.instructorProfiles.findById(link.instructorProfileId);
      const user = profile ? repos.users.findById(profile.userId) : undefined;
      return profile && user ? { ...profile, fullName: user.fullName, email: user.email, roleTitle: link.roleTitle } : null;
    })
    .filter(Boolean);
  const sessions = repos.sessions.findMany((session) => session.offeringId === offering.id);
  const confirmedCount = repos.enrollments.findMany(
    (enrollment) => enrollment.offeringId === offering.id && enrollment.status === "confirmed",
  ).length;
  const reviews = repos.reviews.findMany((review) => review.offeringId === offering.id);

  return {
    ...offering,
    template,
    category: template ? repos.categories.findById(template.categoryId) : null,
    instructors,
    sessions,
    reviews,
    confirmedCount,
    seatsRemaining: Math.max(0, offering.capacity - confirmedCount),
  };
}

function requireEnrollment(id: string) {
  const enrollment = repos.enrollments.findById(id);
  if (!enrollment) throw new ApiError("Enrollment not found", 404);
  return enrollment;
}

function ensureEnrollmentVisible(enrollmentId: string, user: { id: string; role: Role }) {
  const enrollment = requireEnrollment(enrollmentId);
  const offering = repos.seminarOfferings.findById(enrollment.offeringId);
  const isAssignedInstructor = offering ? hasOfferingAssignment(user.id, offering.id) : false;
  if (user.role !== "admin" && user.id !== enrollment.learnerId && !isAssignedInstructor) {
    throw new ApiError("Enrollment is not visible to this user", 403);
  }
  return enrollment;
}

function successfulPaymentForEnrollment(enrollmentId: string) {
  return repos.payments.findOne(
    (payment) => payment.enrollmentId === enrollmentId && payment.status === "successful",
  );
}

function calculateDiscount(code: string, price: number) {
  const coupon = repos.coupons.findOne((row) => row.code.toUpperCase() === code.toUpperCase());
  if (!coupon) throw new ApiError("Coupon not found", 404);
  const today = new Date().toISOString().slice(0, 10);
  if (!coupon.active) throw new ApiError("Coupon is not active", 400);
  if (coupon.validFrom > today || coupon.validTo < today) {
    throw new ApiError("Coupon is outside its valid date range", 400);
  }
  if (coupon.usedCount >= coupon.usageLimit) throw new ApiError("Coupon usage limit reached", 400);
  const raw =
    coupon.discountType === "percentage" ? (price * coupon.discountValue) / 100 : coupon.discountValue;
  return { coupon, discountAmount: Math.min(price, Number(raw.toFixed(2))) };
}

export const authService = {
  login(email: string, password: string) {
    const user = repos.users.findOne(
      (row) => row.email.toLowerCase() === email.toLowerCase() && row.password === password,
    );
    if (!user) throw new ApiError("Invalid email or password", 401);
    return { token: createToken(user.id), user: publicUser(user) };
  },

  register(input: { fullName?: unknown; email?: unknown; password?: unknown }) {
    const fullName = requireString(input.fullName, "Full name");
    const email = requireString(input.email, "Email").toLowerCase();
    const password = requireString(input.password, "Password");
    if (repos.users.findOne((row) => row.email.toLowerCase() === email)) {
      throw new ApiError("User email must be unique", 409);
    }
    const user = repos.users.create({
      fullName,
      email,
      password,
      role: "learner",
      createdAt: todayIso(),
      isActive: true,
    });
    return { token: createToken(user.id), user: publicUser(user) };
  },
};

export const categoryService = {
  all: () => repos.categories.all(),
  create(input: { name?: unknown; description?: unknown }, user?: { role: Role }) {
    assertAdmin(user);
    return repos.categories.create({
      name: requireString(input.name, "Category name"),
      description: String(input.description ?? ""),
      isActive: true,
    });
  },
  update(id: string, input: { name?: unknown; description?: unknown; isActive?: unknown }, user?: { role: Role }) {
    assertAdmin(user);
    const updated = repos.categories.update(id, {
      name: input.name === undefined ? undefined : requireString(input.name, "Category name"),
      description: input.description === undefined ? undefined : String(input.description),
      isActive: input.isActive === undefined ? undefined : Boolean(input.isActive),
    });
    if (!updated) throw new ApiError("Category not found", 404);
    return updated;
  },
  delete(id: string, user?: { role: Role }) {
    assertAdmin(user);
    const hasTemplates = repos.seminarTemplates.findOne((template) => template.categoryId === id);
    if (hasTemplates) throw new ApiError("Cannot delete a category that has seminar templates", 400);
    if (!repos.categories.delete(id)) throw new ApiError("Category not found", 404);
    return { deleted: true };
  },
};

export const seminarService = {
  all(query: { search?: string; categoryId?: string; difficulty?: string }) {
    const search = query.search?.toLowerCase() ?? "";
    return repos.seminarTemplates
      .all()
      .filter((seminar) => !search || seminar.title.toLowerCase().includes(search))
      .filter((seminar) => !query.categoryId || seminar.categoryId === query.categoryId)
      .filter((seminar) => !query.difficulty || seminar.difficulty === query.difficulty)
      .map((seminar) => ({ ...seminar, category: repos.categories.findById(seminar.categoryId) }));
  },
  byId(id: string) {
    const details = templateDetails(id);
    if (!details) throw new ApiError("Seminar template not found", 404);
    return details;
  },
  create(input: Record<string, unknown>, user?: { role: Role }) {
    assertAdmin(user);
    const categoryId = requireString(input.categoryId, "Category");
    if (!repos.categories.findById(categoryId)) throw new ApiError("Category not found", 404);
    return repos.seminarTemplates.create({
      categoryId,
      title: requireString(input.title, "Title"),
      description: String(input.description ?? ""),
      difficulty: (input.difficulty as "beginner" | "intermediate" | "advanced") ?? "beginner",
      language: String(input.language ?? "English"),
      estimatedDurationHours: toNumber(input.estimatedDurationHours ?? 1, "Duration"),
      certificateEligible: Boolean(input.certificateEligible ?? true),
      isActive: Boolean(input.isActive ?? true),
    });
  },
  update(id: string, input: Record<string, unknown>, user?: { role: Role }) {
    assertAdmin(user);
    const updated = repos.seminarTemplates.update(id, input as never);
    if (!updated) throw new ApiError("Seminar template not found", 404);
    return updated;
  },
  delete(id: string, user?: { role: Role }) {
    assertAdmin(user);
    if (repos.seminarOfferings.findOne((offering) => offering.seminarTemplateId === id)) {
      throw new ApiError("Cannot delete a seminar template with offerings", 400);
    }
    if (!repos.seminarTemplates.delete(id)) throw new ApiError("Seminar template not found", 404);
    return { deleted: true };
  },
};

export const offeringService = {
  all() {
    return repos.seminarOfferings.all().map((offering) => offeringDetails(offering.id));
  },
  byId(id: string) {
    const offering = repos.seminarOfferings.findById(id);
    if (!offering) throw new ApiError("Offering not found", 404);
    return { ...offering, template: repos.seminarTemplates.findById(offering.seminarTemplateId) };
  },
  details(id: string) {
    const details = offeringDetails(id);
    if (!details) throw new ApiError("Offering not found", 404);
    return details;
  },
  create(input: Record<string, unknown>, user?: { role: Role }) {
    assertAdmin(user);
    const seminarTemplateId = requireString(input.seminarTemplateId, "Seminar template");
    if (!repos.seminarTemplates.findById(seminarTemplateId)) throw new ApiError("Seminar template not found", 404);
    const capacity = toNumber(input.capacity, "Capacity");
    const price = toNumber(input.price ?? 0, "Price");
    const startDate = requireString(input.startDate, "Start date");
    const endDate = requireString(input.endDate, "End date");
    if (capacity <= 0) throw new ApiError("Offering capacity must be greater than 0", 400);
    if (price < 0) throw new ApiError("Offering price must be greater than or equal to 0", 400);
    if (endDate < startDate) throw new ApiError("Offering end date must be after or equal to start date", 400);
    return repos.seminarOfferings.create({
      seminarTemplateId,
      title: requireString(input.title, "Offering title"),
      startDate,
      endDate,
      registrationDeadline: requireString(input.registrationDeadline, "Registration deadline"),
      capacity,
      price,
      status: (input.status as OfferingStatus) ?? "draft",
      locationType: (input.locationType as "online" | "hybrid" | "in-person") ?? "online",
    });
  },
  update(id: string, input: Record<string, unknown>, user?: { role: Role }) {
    assertAdmin(user);
    const existing = repos.seminarOfferings.findById(id);
    if (!existing) throw new ApiError("Offering not found", 404);
    const capacity = input.capacity === undefined ? existing.capacity : toNumber(input.capacity, "Capacity");
    const price = input.price === undefined ? existing.price : toNumber(input.price, "Price");
    const startDate = String(input.startDate ?? existing.startDate);
    const endDate = String(input.endDate ?? existing.endDate);
    if (capacity <= 0) throw new ApiError("Offering capacity must be greater than 0", 400);
    if (price < 0) throw new ApiError("Offering price must be greater than or equal to 0", 400);
    if (endDate < startDate) throw new ApiError("Offering end date must be after or equal to start date", 400);
    const patch: Partial<SeminarOffering> = { ...input, capacity, price, startDate, endDate };
    return repos.seminarOfferings.update(id, patch);
  },
  delete(id: string, user?: { role: Role }) {
    assertAdmin(user);
    if (repos.enrollments.findOne((enrollment) => enrollment.offeringId === id)) {
      throw new ApiError("Cannot delete an offering with enrollments", 400);
    }
    if (!repos.seminarOfferings.delete(id)) throw new ApiError("Offering not found", 404);
    return { deleted: true };
  },
};

export const sessionService = {
  forOffering(offeringId: string) {
    return repos.sessions.findMany((session) => session.offeringId === offeringId).map((session) => ({
      ...session,
      resources: repos.sessionResources.findMany((resource) => resource.sessionId === session.id),
      questions: repos.sessionQuestions.findMany((question) => question.sessionId === session.id),
    }));
  },
  byId(id: string) {
    const session = repos.sessions.findById(id);
    if (!session) throw new ApiError("Session not found", 404);
    return {
      ...session,
      resources: repos.sessionResources.findMany((resource) => resource.sessionId === session.id),
      attendance: repos.sessionAttendance.findMany((attendance) => attendance.sessionId === session.id),
    };
  },
  create(input: Record<string, unknown>, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const offeringId = requireString(input.offeringId, "Offering");
    if (user?.role === "instructor" && !hasOfferingAssignment(user.id, offeringId)) {
      throw new ApiError("Instructor is not assigned to this offering", 403);
    }
    return repos.sessions.create({
      offeringId,
      title: requireString(input.title, "Session title"),
      description: String(input.description ?? ""),
      sessionDate: requireString(input.sessionDate, "Session date"),
      startTime: requireString(input.startTime, "Start time"),
      endTime: requireString(input.endTime, "End time"),
      meetingLink: String(input.meetingLink ?? ""),
      recordingLink: input.recordingLink ? String(input.recordingLink) : undefined,
    });
  },
  update(id: string, input: Record<string, unknown>, user?: { id: string; role: Role }) {
    const session = repos.sessions.findById(id);
    if (!session) throw new ApiError("Session not found", 404);
    assertInstructorOrAdmin(user);
    if (user?.role === "instructor" && !hasOfferingAssignment(user.id, session.offeringId)) {
      throw new ApiError("Instructor is not assigned to this offering", 403);
    }
    return repos.sessions.update(id, input as never);
  },
  delete(id: string, user?: { id: string; role: Role }) {
    const session = repos.sessions.findById(id);
    if (!session) throw new ApiError("Session not found", 404);
    assertInstructorOrAdmin(user);
    if (user?.role === "instructor" && !hasOfferingAssignment(user.id, session.offeringId)) {
      throw new ApiError("Instructor is not assigned to this offering", 403);
    }
    repos.sessions.delete(id);
    return { deleted: true };
  },
};

export const enrollmentService = {
  all(user?: { role: Role; id: string }) {
    if (user?.role === "admin") return repos.enrollments.all().map(enrollmentView);
    return this.my(user);
  },
  my(user?: { id: string }) {
    if (!user) throw new ApiError("Authentication required", 401);
    return repos.enrollments.findMany((enrollment) => enrollment.learnerId === user.id).map(enrollmentView);
  },
  create(input: { offeringId?: unknown; couponCode?: unknown }, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    if (user.role !== "learner") throw new ApiError("Only learners can enroll", 403);
    const offeringId = requireString(input.offeringId, "Offering");
    const offering = repos.seminarOfferings.findById(offeringId);
    if (!offering) throw new ApiError("Offering not found", 404);
    if (offering.status !== "published") throw new ApiError("Only published offerings can be enrolled in", 400);
    if (repos.enrollments.findOne((row) => row.learnerId === user.id && row.offeringId === offeringId)) {
      throw new ApiError("A learner cannot enroll in the same offering twice", 409);
    }
    const confirmedCount = repos.enrollments.findMany(
      (row) => row.offeringId === offeringId && row.status === "confirmed",
    ).length;
    if (confirmedCount >= offering.capacity) throw new ApiError("Confirmed enrollments cannot exceed capacity", 400);

    let finalPrice = offering.price;
    let couponRedemptionId: string | undefined;
    if (input.couponCode && offering.price > 0) {
      const { coupon, discountAmount } = calculateDiscount(String(input.couponCode), offering.price);
      finalPrice = Math.max(0, offering.price - discountAmount);
      const redemption = repos.couponRedemptions.create({
        couponId: coupon.id,
        enrollmentId: "pending",
        learnerId: user.id,
        discountAmount,
        redeemedAt: todayIso(),
      });
      coupon.usedCount += 1;
      couponRedemptionId = redemption.id;
    }

    const template = repos.seminarTemplates.findById(offering.seminarTemplateId);
    const enrollment = repos.enrollments.create({
      learnerId: user.id,
      offeringId,
      status: finalPrice === 0 ? "confirmed" : "pending",
      enrolledAt: todayIso(),
      couponRedemptionId,
      finalPrice,
      paymentStatus: finalPrice === 0 ? "not_required" : "pending",
      certificateEligible: Boolean(template?.certificateEligible),
    });
    if (couponRedemptionId) repos.couponRedemptions.update(couponRedemptionId, { enrollmentId: enrollment.id });
    return enrollmentView(enrollment);
  },
  status(id: string, status: EnrollmentStatus, user?: { role: Role }) {
    assertAdmin(user);
    const updated = repos.enrollments.update(id, { status });
    if (!updated) throw new ApiError("Enrollment not found", 404);
    return enrollmentView(updated);
  },
  complete(id: string, user?: { role: Role; id: string }) {
    assertInstructorOrAdmin(user);
    const enrollment = requireEnrollment(id);
    const offering = repos.seminarOfferings.findById(enrollment.offeringId);
    if (user?.role === "instructor" && offering && !hasOfferingAssignment(user.id, offering.id)) {
      throw new ApiError("Instructor is not assigned to this offering", 403);
    }
    enrollment.status = "completed";
    enrollment.completedAt = todayIso();
    return enrollmentView(enrollment);
  },
};

function enrollmentView(enrollment: ReturnType<typeof repos.enrollments.findById> extends infer T ? NonNullable<T> : never) {
  const offering = repos.seminarOfferings.findById(enrollment.offeringId);
  const template = offering ? repos.seminarTemplates.findById(offering.seminarTemplateId) : undefined;
  const learner = repos.users.findById(enrollment.learnerId);
  return { ...enrollment, offering, template, learner: learner ? publicUser(learner) : null };
}

export const paymentService = {
  all(user?: { role: Role }) {
    if (user?.role !== "admin") throw new ApiError("Admin access required", 403);
    return repos.payments.all().map(paymentView);
  },
  forEnrollment(enrollmentId: string, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    ensureEnrollmentVisible(enrollmentId, user);
    return repos.payments.findMany((payment) => payment.enrollmentId === enrollmentId).map(paymentView);
  },
  simulate(input: { enrollmentId?: unknown; method?: unknown; forceStatus?: PaymentStatus }, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    const enrollment = ensureEnrollmentVisible(requireString(input.enrollmentId, "Enrollment"), user);
    if (enrollment.finalPrice === 0) throw new ApiError("Free offerings do not require payment", 400);
    if (successfulPaymentForEnrollment(enrollment.id)) {
      throw new ApiError("Only one successful payment should exist for one paid enrollment", 400);
    }
    const status: PaymentStatus = input.forceStatus ?? "successful";
    const payment = repos.payments.create({
      enrollmentId: enrollment.id,
      amount: enrollment.finalPrice,
      method: (input.method as "card" | "cash" | "wallet") ?? "card",
      status,
      transactionRef: `TXN-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
      paidAt: status === "successful" ? todayIso() : undefined,
      createdAt: todayIso(),
    });
    enrollment.paymentStatus = status === "successful" ? "paid" : "failed";
    if (status === "successful") enrollment.status = "confirmed";
    return paymentView(payment);
  },
};

function paymentView(payment: ReturnType<typeof repos.payments.findById> extends infer T ? NonNullable<T> : never) {
  return { ...payment, enrollment: repos.enrollments.findById(payment.enrollmentId) };
}

export const couponService = {
  all(user?: { role: Role }) {
    assertAdmin(user);
    return repos.coupons.all();
  },
  create(input: Record<string, unknown>, user?: { role: Role }) {
    assertAdmin(user);
    const code = requireString(input.code, "Coupon code").toUpperCase();
    if (repos.coupons.findOne((coupon) => coupon.code === code)) throw new ApiError("Coupon code must be unique", 409);
    return repos.coupons.create({
      code,
      discountType: (input.discountType as "percentage" | "fixed") ?? "percentage",
      discountValue: toNumber(input.discountValue, "Discount value"),
      active: Boolean(input.active ?? true),
      validFrom: requireString(input.validFrom, "Valid from"),
      validTo: requireString(input.validTo, "Valid to"),
      usageLimit: toNumber(input.usageLimit ?? 1, "Usage limit"),
      usedCount: 0,
    });
  },
  validate(input: { code?: unknown; offeringId?: unknown }) {
    const offering = repos.seminarOfferings.findById(requireString(input.offeringId, "Offering"));
    if (!offering) throw new ApiError("Offering not found", 404);
    const result = calculateDiscount(requireString(input.code, "Coupon code"), offering.price);
    return { coupon: result.coupon, discountAmount: result.discountAmount, finalPrice: offering.price - result.discountAmount };
  },
  redeem(input: { code?: unknown; enrollmentId?: unknown }, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    const enrollment = ensureEnrollmentVisible(requireString(input.enrollmentId, "Enrollment"), user);
    if (enrollment.couponRedemptionId) throw new ApiError("An enrollment can use at most one coupon", 400);
    const result = calculateDiscount(requireString(input.code, "Coupon code"), enrollment.finalPrice);
    const redemption = repos.couponRedemptions.create({
      couponId: result.coupon.id,
      enrollmentId: enrollment.id,
      learnerId: enrollment.learnerId,
      discountAmount: result.discountAmount,
      redeemedAt: todayIso(),
    });
    result.coupon.usedCount += 1;
    enrollment.couponRedemptionId = redemption.id;
    enrollment.finalPrice = Math.max(0, enrollment.finalPrice - result.discountAmount);
    return { redemption, enrollment };
  },
};

export const attendanceService = {
  forSession(sessionId: string, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    const session = repos.sessions.findById(sessionId);
    if (!session) throw new ApiError("Session not found", 404);
    if (user.role === "learner") {
      const mine = repos.enrollments.findMany((enrollment) => enrollment.learnerId === user.id).map((row) => row.id);
      return repos.sessionAttendance.findMany(
        (attendance) => attendance.sessionId === sessionId && mine.includes(attendance.enrollmentId),
      );
    }
    return repos.sessionAttendance.findMany((attendance) => attendance.sessionId === sessionId);
  },
  record(input: { sessionId?: unknown; enrollmentId?: unknown; status?: AttendanceStatus }, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const sessionId = requireString(input.sessionId, "Session");
    const enrollmentId = requireString(input.enrollmentId, "Enrollment");
    const session = repos.sessions.findById(sessionId);
    const enrollment = repos.enrollments.findById(enrollmentId);
    if (!session || !enrollment) throw new ApiError("Session or enrollment not found", 404);
    if (session.offeringId !== enrollment.offeringId) {
      throw new ApiError("Attendance is recorded per session and per enrollment in the same offering", 400);
    }
    const existing = repos.sessionAttendance.findOne(
      (row) => row.sessionId === sessionId && row.enrollmentId === enrollmentId,
    );
    if (existing) {
      return repos.sessionAttendance.update(existing.id, {
        status: input.status ?? "present",
        markedByUserId: user!.id,
        markedAt: todayIso(),
      });
    }
    return repos.sessionAttendance.create({
      sessionId,
      enrollmentId,
      status: input.status ?? "present",
      markedByUserId: user!.id,
      markedAt: todayIso(),
    });
  },
  update(id: string, status: AttendanceStatus, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const updated = repos.sessionAttendance.update(id, { status, markedByUserId: user!.id, markedAt: todayIso() });
    if (!updated) throw new ApiError("Attendance record not found", 404);
    return updated;
  },
};

export const certificateService = {
  my(user?: { id: string }) {
    if (!user) throw new ApiError("Authentication required", 401);
    return repos.certificates.findMany((certificate) => certificate.learnerId === user.id).map(certificateView);
  },
  issue(input: { enrollmentId?: unknown }, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const enrollment = requireEnrollment(requireString(input.enrollmentId, "Enrollment"));
    if (enrollment.status !== "completed" || !enrollment.certificateEligible) {
      throw new ApiError("Certificates can only be issued for completed and certificate-eligible enrollments", 400);
    }
    if (repos.certificates.findOne((certificate) => certificate.enrollmentId === enrollment.id)) {
      throw new ApiError("Each enrollment can have at most one certificate", 400);
    }
    const certificate = repos.certificates.create({
      enrollmentId: enrollment.id,
      learnerId: enrollment.learnerId,
      certificateCode: `CERT-${enrollment.id.toUpperCase()}-${Date.now()}`,
      issuedAt: todayIso(),
    });
    return certificateView(certificate);
  },
  verify(code: string) {
    const certificate = repos.certificates.findOne((row) => row.certificateCode === code);
    if (!certificate) throw new ApiError("Certificate not found", 404);
    return certificateView(certificate);
  },
};

function certificateView(certificate: ReturnType<typeof repos.certificates.findById> extends infer T ? NonNullable<T> : never) {
  const enrollment = repos.enrollments.findById(certificate.enrollmentId);
  const learner = repos.users.findById(certificate.learnerId);
  return { ...certificate, enrollment, learner: learner ? publicUser(learner) : null };
}

export const reviewService = {
  forOffering(offeringId: string) {
    return repos.reviews.findMany((review) => review.offeringId === offeringId).map(reviewView);
  },
  create(input: { enrollmentId?: unknown; rating?: unknown; comment?: unknown }, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    const enrollment = requireEnrollment(requireString(input.enrollmentId, "Enrollment"));
    if (enrollment.learnerId !== user.id && user.role !== "admin") throw new ApiError("Cannot review this enrollment", 403);
    if (enrollment.status !== "completed") throw new ApiError("Reviews can only be submitted after completion", 400);
    const rating = toNumber(input.rating, "Rating");
    if (rating < 1 || rating > 5) throw new ApiError("Review rating must be between 1 and 5", 400);
    if (repos.reviews.findOne((review) => review.enrollmentId === enrollment.id)) {
      throw new ApiError("Each enrollment can have at most one review", 400);
    }
    return repos.reviews.create({
      enrollmentId: enrollment.id,
      offeringId: enrollment.offeringId,
      learnerId: enrollment.learnerId,
      rating,
      comment: String(input.comment ?? ""),
      createdAt: todayIso(),
    });
  },
};

function reviewView(review: ReturnType<typeof repos.reviews.findById> extends infer T ? NonNullable<T> : never) {
  const learner = repos.users.findById(review.learnerId);
  return { ...review, learner: learner ? publicUser(learner) : null };
}

export const questionService = {
  forSession(sessionId: string) {
    return repos.sessionQuestions.findMany((question) => question.sessionId === sessionId).map(questionView);
  },
  ask(input: { sessionId?: unknown; enrollmentId?: unknown; title?: unknown; body?: unknown }, user?: { id: string; role: Role }) {
    if (!user) throw new ApiError("Authentication required", 401);
    const sessionId = requireString(input.sessionId, "Session");
    const enrollmentId = requireString(input.enrollmentId, "Enrollment");
    const session = repos.sessions.findById(sessionId);
    const enrollment = requireEnrollment(enrollmentId);
    if (!session) throw new ApiError("Session not found", 404);
    if (enrollment.learnerId !== user.id) throw new ApiError("Learners can only ask questions for their enrollments", 403);
    if (session.offeringId !== enrollment.offeringId) {
      throw new ApiError("Questions must belong to a session and an enrollment in the same offering", 400);
    }
    return questionView(
      repos.sessionQuestions.create({
        sessionId,
        enrollmentId,
        learnerId: user.id,
        title: requireString(input.title, "Question title"),
        body: requireString(input.body, "Question body"),
        status: "open",
        createdAt: todayIso(),
      }),
    );
  },
  answer(questionId: string, input: { body?: unknown }, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const question = repos.sessionQuestions.findById(questionId);
    if (!question) throw new ApiError("Question not found", 404);
    const session = repos.sessions.findById(question.sessionId);
    if (user?.role === "instructor" && session && !hasOfferingAssignment(user.id, session.offeringId)) {
      throw new ApiError("Answers must belong to a question and an assigned instructor", 403);
    }
    const answer = repos.sessionAnswers.create({
      questionId,
      instructorUserId: user!.id,
      body: requireString(input.body, "Answer"),
      createdAt: todayIso(),
    });
    question.status = "answered";
    return { answer, question: questionView(question) };
  },
  status(questionId: string, status: QuestionStatus, user?: { id: string; role: Role }) {
    assertInstructorOrAdmin(user);
    const updated = repos.sessionQuestions.update(questionId, { status });
    if (!updated) throw new ApiError("Question not found", 404);
    return questionView(updated);
  },
};

function questionView(question: ReturnType<typeof repos.sessionQuestions.findById> extends infer T ? NonNullable<T> : never) {
  return {
    ...question,
    learner: publicUser(repos.users.findById(question.learnerId)!),
    answers: repos.sessionAnswers.findMany((answer) => answer.questionId === question.id).map((answer) => ({
      ...answer,
      instructor: publicUser(repos.users.findById(answer.instructorUserId)!),
    })),
  };
}

export const instructorService = {
  dashboard(user?: { id: string; role: Role }) {
    if (!user || user.role !== "instructor") throw new ApiError("Instructor access required", 403);
    const profile = repos.instructorProfiles.findOne((row) => row.userId === user.id);
    if (!profile) throw new ApiError("Instructor profile not found", 404);
    const links = repos.offeringInstructors.findMany((row) => row.instructorProfileId === profile.id);
    const offerings = links.map((link) => offeringDetails(link.offeringId));
    const offeringIds = links.map((link) => link.offeringId);
    const sessions = repos.sessions.findMany((session) => offeringIds.includes(session.offeringId));
    const openQuestions = repos.sessionQuestions
      .findMany((question) => sessions.some((session) => session.id === question.sessionId) && question.status === "open")
      .map(questionView);
    return { profile, offerings, sessions, openQuestions };
  },
};

export const adminService = {
  stats() {
    const successfulPayments = repos.payments.findMany((payment) => payment.status === "successful");
    const reviews = repos.reviews.all();
    return {
      totalUsers: repos.users.all().length,
      totalLearners: repos.users.findMany((user) => user.role === "learner").length,
      totalInstructors: repos.users.findMany((user) => user.role === "instructor").length,
      totalCategories: repos.categories.all().length,
      totalSeminarTemplates: repos.seminarTemplates.all().length,
      totalOfferings: repos.seminarOfferings.all().length,
      totalSessions: repos.sessions.all().length,
      totalEnrollments: repos.enrollments.all().length,
      totalPayments: repos.payments.all().length,
      successfulPayments: successfulPayments.length,
      totalRevenue: successfulPayments.reduce((sum, payment) => sum + payment.amount, 0),
      totalCertificates: repos.certificates.all().length,
      averageReviewRating:
        reviews.length === 0 ? 0 : Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(2)),
    };
  },
  tables() {
    return {
      users: repos.users.all().map(publicUser),
      instructorProfiles: repos.instructorProfiles.all(),
      categories: repos.categories.all(),
      seminars: seminarService.all({}),
      offerings: offeringService.all(),
      offeringInstructors: repos.offeringInstructors.all(),
      sessions: repos.sessions.all(),
      enrollments: repos.enrollments.all().map(enrollmentView),
      payments: repos.payments.all().map(paymentView),
      coupons: repos.coupons.all(),
      couponRedemptions: repos.couponRedemptions.all(),
      resources: repos.sessionResources.all(),
      attendance: repos.sessionAttendance.all(),
      certificates: repos.certificates.all().map(certificateView),
      reviews: repos.reviews.all().map(reviewView),
      questions: repos.sessionQuestions.all().map(questionView),
      answers: repos.sessionAnswers.all(),
    };
  },
};
