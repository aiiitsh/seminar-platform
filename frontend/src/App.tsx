import { Route, Routes } from "react-router-dom";
import { DashboardLayout } from "./layouts/DashboardLayout";
import {
  AdminDashboardPage,
  AttendancePage,
  CategoriesPage,
  CertificatesPage,
  DashboardPage,
  EnrollmentPage,
  InstructorDashboardPage,
  LoginPage,
  MyEnrollmentsPage,
  NotFoundPage,
  OfferingDetailsPage,
  OfferingsPage,
  PaymentPage,
  QuestionsPage,
  RegisterPage,
  ResourcesPage,
  ReviewsPage,
  SeminarDetailsPage,
  SeminarsPage,
  SessionsPage,
} from "./pages/Pages";
import { ProtectedRoute } from "./routes/ProtectedRoute";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/seminars" element={<SeminarsPage />} />
        <Route path="/seminars/:id" element={<SeminarDetailsPage />} />
        <Route path="/offerings" element={<OfferingsPage />} />
        <Route path="/offerings/:id" element={<OfferingDetailsPage />} />
        <Route path="/enroll/:offeringId" element={<EnrollmentPage />} />
        <Route path="/payment/:enrollmentId" element={<PaymentPage />} />
        <Route path="/my-enrollments" element={<MyEnrollmentsPage />} />
        <Route path="/sessions" element={<SessionsPage />} />
        <Route path="/sessions/:offeringId" element={<SessionsPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/questions" element={<QuestionsPage />} />
        <Route path="/certificates" element={<CertificatesPage />} />
        <Route path="/reviews" element={<ReviewsPage />} />
        <Route path="/instructor" element={<InstructorDashboardPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
