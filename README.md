# Website Offering Seminars

Bonus project for Database Systems.

Student: Ahmed Hesham

Course: Database Systems Spring 2026

This is a full-stack web application for offering and managing seminars. It uses a Node.js/Express/TypeScript REST API and a React/Vite/TypeScript frontend. The data layer is intentionally implemented as an in-memory mock database, so the app runs without Docker, Prisma, Firebase, MongoDB, Supabase, or any external database.

## Architecture

Backend flow: Route -> Service -> Repository -> Mock Database

Frontend flow: React Router pages -> Axios API client -> Express REST API

## Local Run

Backend:

```bash
cd backend
npm install
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Backend API: http://localhost:4000

Frontend: http://localhost:5173

## Test Accounts

- Learner: `learner@test.com` / `123456`
- Instructor: `instructor@test.com` / `123456`
- Admin: `admin@test.com` / `123456`

## Entity List

The project includes 17 entities: USER_ACCOUNT, INSTRUCTOR_PROFILE, CATEGORY, SEMINAR_TEMPLATE, SEMINAR_OFFERING, OFFERING_INSTRUCTOR, SESSION, ENROLLMENT, PAYMENT, COUPON, COUPON_REDEMPTION, SESSION_RESOURCE, SESSION_ATTENDANCE, CERTIFICATE, REVIEW, SESSION_QUESTION, and SESSION_ANSWER.

## Features

Core business rules include role-based login, enrollment capacity checks, coupon validation, payment confirmation, attendance marking, certificate eligibility, reviews for completed enrollments, learner questions, instructor answers, instructor dashboard data, and admin table summaries.

The mock database is intentional: it keeps the project easy to run on any laptop while preserving the shape of a real database-backed full-stack application.
