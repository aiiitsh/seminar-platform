import { Router } from "express";
import { authenticate, optionalAuth, requireRole } from "../middleware/auth.js";
import { repos } from "../repositories/index.js";
import {
  adminService,
  attendanceService,
  authService,
  categoryService,
  certificateService,
  couponService,
  enrollmentService,
  instructorService,
  offeringService,
  paymentService,
  questionService,
  reviewService,
  seminarService,
  sessionService,
} from "../services/platformServices.js";
import { ApiError } from "../utils/http.js";
import type { AttendanceStatus, EnrollmentStatus, PaymentStatus, QuestionStatus } from "../models/types.js";

export const apiRouter = Router();

function routeParam(value: string | string[] | undefined, name: string) {
  if (Array.isArray(value)) return value[0] ?? "";
  if (!value) throw new ApiError(`Missing route parameter: ${name}`, 400);
  return value;
}

apiRouter.get("/health", (_req, res) => res.json({ ok: true, project: "seminar-platform" }));

apiRouter.post("/auth/login", (req, res) => res.json(authService.login(req.body.email, req.body.password)));
apiRouter.post("/auth/register", (req, res) => res.status(201).json(authService.register(req.body)));
apiRouter.get("/auth/me", authenticate, (req, res) => res.json({ user: req.user }));

apiRouter.get("/categories", (_req, res) => res.json(categoryService.all()));
apiRouter.post("/categories", authenticate, requireRole("admin"), (req, res) =>
  res.status(201).json(categoryService.create(req.body, req.user)),
);
apiRouter.put("/categories/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(categoryService.update(routeParam(req.params.id, "id"), req.body, req.user)),
);
apiRouter.delete("/categories/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(categoryService.delete(routeParam(req.params.id, "id"), req.user)),
);

apiRouter.get("/seminars", (req, res) =>
  res.json(
    seminarService.all({
      search: String(req.query.search ?? ""),
      categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
      difficulty: req.query.difficulty ? String(req.query.difficulty) : undefined,
    }),
  ),
);
apiRouter.get("/seminars/:id", (req, res) => res.json(seminarService.byId(routeParam(req.params.id, "id"))));
apiRouter.post("/seminars", authenticate, requireRole("admin"), (req, res) =>
  res.status(201).json(seminarService.create(req.body, req.user)),
);
apiRouter.put("/seminars/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(seminarService.update(routeParam(req.params.id, "id"), req.body, req.user)),
);
apiRouter.delete("/seminars/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(seminarService.delete(routeParam(req.params.id, "id"), req.user)),
);

apiRouter.get("/offerings", (_req, res) => res.json(offeringService.all()));
apiRouter.get("/offerings/:id", (req, res) => res.json(offeringService.byId(routeParam(req.params.id, "id"))));
apiRouter.get("/offerings/:id/details", (req, res) => res.json(offeringService.details(routeParam(req.params.id, "id"))));
apiRouter.post("/offerings", authenticate, requireRole("admin"), (req, res) =>
  res.status(201).json(offeringService.create(req.body, req.user)),
);
apiRouter.put("/offerings/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(offeringService.update(routeParam(req.params.id, "id"), req.body, req.user)),
);
apiRouter.delete("/offerings/:id", authenticate, requireRole("admin"), (req, res) =>
  res.json(offeringService.delete(routeParam(req.params.id, "id"), req.user)),
);

apiRouter.get("/offerings/:offeringId/sessions", (req, res) =>
  res.json(sessionService.forOffering(routeParam(req.params.offeringId, "offeringId"))),
);
apiRouter.get("/sessions/:id", (req, res) => res.json(sessionService.byId(routeParam(req.params.id, "id"))));
apiRouter.get("/sessions/:id/resources", (req, res) =>
  res.json(repos.sessionResources.findMany((resource) => resource.sessionId === routeParam(req.params.id, "id"))),
);
apiRouter.post("/sessions", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.status(201).json(sessionService.create(req.body, req.user)),
);
apiRouter.put("/sessions/:id", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.json(sessionService.update(routeParam(req.params.id, "id"), req.body, req.user)),
);
apiRouter.delete("/sessions/:id", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.json(sessionService.delete(routeParam(req.params.id, "id"), req.user)),
);

apiRouter.get("/enrollments", authenticate, (req, res) => res.json(enrollmentService.all(req.user)));
apiRouter.get("/enrollments/my", authenticate, (req, res) => res.json(enrollmentService.my(req.user)));
apiRouter.post("/enrollments", authenticate, (req, res) =>
  res.status(201).json(enrollmentService.create(req.body, req.user)),
);
apiRouter.patch("/enrollments/:id/status", authenticate, requireRole("admin"), (req, res) =>
  res.json(enrollmentService.status(routeParam(req.params.id, "id"), req.body.status as EnrollmentStatus, req.user)),
);
apiRouter.patch("/enrollments/:id/complete", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.json(enrollmentService.complete(routeParam(req.params.id, "id"), req.user)),
);

apiRouter.get("/payments", authenticate, requireRole("admin"), (req, res) => res.json(paymentService.all(req.user)));
apiRouter.get("/enrollments/:enrollmentId/payments", authenticate, (req, res) =>
  res.json(paymentService.forEnrollment(routeParam(req.params.enrollmentId, "enrollmentId"), req.user)),
);
apiRouter.post("/payments/simulate", authenticate, (req, res) =>
  res.status(201).json(
    paymentService.simulate(
      { ...req.body, forceStatus: req.body.forceStatus as PaymentStatus | undefined },
      req.user,
    ),
  ),
);

apiRouter.get("/coupons", authenticate, requireRole("admin"), (req, res) => res.json(couponService.all(req.user)));
apiRouter.post("/coupons", authenticate, requireRole("admin"), (req, res) =>
  res.status(201).json(couponService.create(req.body, req.user)),
);
apiRouter.post("/coupons/validate", optionalAuth, (req, res) => res.json(couponService.validate(req.body)));
apiRouter.post("/coupons/redeem", authenticate, (req, res) => res.json(couponService.redeem(req.body, req.user)));

apiRouter.get("/sessions/:sessionId/attendance", authenticate, (req, res) =>
  res.json(attendanceService.forSession(routeParam(req.params.sessionId, "sessionId"), req.user)),
);
apiRouter.post("/attendance", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.status(201).json(attendanceService.record(req.body, req.user)),
);
apiRouter.patch("/attendance/:id", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.json(attendanceService.update(routeParam(req.params.id, "id"), req.body.status as AttendanceStatus, req.user)),
);

apiRouter.get("/certificates/my", authenticate, (req, res) => res.json(certificateService.my(req.user)));
apiRouter.post("/certificates/issue", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.status(201).json(certificateService.issue(req.body, req.user)),
);
apiRouter.get("/certificates/verify/:certificateCode", (req, res) =>
  res.json(certificateService.verify(routeParam(req.params.certificateCode, "certificateCode"))),
);

apiRouter.get("/offerings/:offeringId/reviews", (req, res) =>
  res.json(reviewService.forOffering(routeParam(req.params.offeringId, "offeringId"))),
);
apiRouter.post("/reviews", authenticate, (req, res) => res.status(201).json(reviewService.create(req.body, req.user)));

apiRouter.get("/sessions/:sessionId/questions", (req, res) =>
  res.json(questionService.forSession(routeParam(req.params.sessionId, "sessionId"))),
);
apiRouter.post("/questions", authenticate, (req, res) => res.status(201).json(questionService.ask(req.body, req.user)));
apiRouter.post("/questions/:questionId/answers", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.status(201).json(questionService.answer(routeParam(req.params.questionId, "questionId"), req.body, req.user)),
);
apiRouter.patch("/questions/:questionId/status", authenticate, requireRole("instructor", "admin"), (req, res) =>
  res.json(questionService.status(routeParam(req.params.questionId, "questionId"), req.body.status as QuestionStatus, req.user)),
);

apiRouter.get("/instructor/dashboard", authenticate, requireRole("instructor"), (req, res) =>
  res.json(instructorService.dashboard(req.user)),
);

apiRouter.get("/admin/stats", authenticate, requireRole("admin"), (_req, res) => res.json(adminService.stats()));
apiRouter.get("/admin/tables", authenticate, requireRole("admin"), (_req, res) => res.json(adminService.tables()));

apiRouter.get("/resources", (_req, res) => res.json(repos.sessionResources.all()));
apiRouter.get("/questions", (_req, res) => res.json(repos.sessionQuestions.all()));
apiRouter.get("/answers", (_req, res) => res.json(repos.sessionAnswers.all()));

apiRouter.use((_req, _res) => {
  throw new ApiError("API endpoint not found", 404);
});
