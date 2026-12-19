# Admas University — TVET HNS Grade Management System

[[https://github.com/Muraeanone/tvet-hns2-grade-system/actions/workflows/ci.yml/badge.svg]](https://github.com/Muraeanone/tvet-hns2-grade-system/actions/workflows/ci.yml)

A full-stack, role-based academic grade management and reporting portal built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase (PostgreSQL + Auth + Row-Level Security)**.

**Live Demo:** [tvet-hns2-grade-system.vercel.app](https://tvet-hns2-grade-system.vercel.app)

## Screenshots

### Admin Dashboard & Audit Log
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Lecturer Result Upload
![Lecturer Result Upload](docs/screenshots/lecturer-upload.png)

### Student Dashboard
![Student Dashboard](docs/screenshots/student-dashboard.png)

### Student Results & Weighted Assessment Breakdown
![Student Results](docs/screenshots/student-results.png)

## Key Features

- **Role-Based Access Control (RBAC):** Dedicated Admin, Lecturer, and Student portals protected by Next.js middleware, server-side role guards, and PostgreSQL Row-Level Security (RLS).
- **Result Approval Workflow:** Enforced `draft → submitted → approved → published` lifecycle with rejection feedback, global/per-term visibility controls, and audit logging.
- **Weighted Grading Engine:** Configurable assessment categories (Class Tests, Assignments, Quizzes, Midterm, Practical, Final), pass mark thresholds, and letter grade scales.
- **Bulk Excel/CSV Imports:** SheetJS (`xlsx`) support for student registration and mark uploads with duplicate and range validation.
- **Official Printable Reports:** Print/PDF-ready student academic transcripts with dynamic institution branding and assessment breakdowns.
- **Detailed Staff & Student Profiles:** Extended fields for lecturer qualifications, office/room, employment type, address, and student emergency contacts.
- **Automated Verification:** 27 Node.js unit and security audit tests (`node --test`) covering RBAC, grading math, migrations, and key isolation.

## Tech Stack

- **Frontend / Full-Stack:** Next.js 14.2.25, React 18, TypeScript 5.7, Tailwind CSS 3.4, Lucide React
- **Backend / Database:** Supabase (PostgreSQL, Auth, RLS), `@supabase/ssr`, `server-only`
- **Validation & Data:** Zod 4, SheetJS (`xlsx`)
- **Testing & CI/CD:** Node.js Test Runner, GitHub Actions, Vercel

## Local Setup

1. Clone the repository and install dependencies: `git clone https://github.com/Muraeanone/tvet-hns2-grade-system.git && cd tvet-hns2-grade-system && npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase credentials: `cp .env.example .env.local`
3. Run SQL migrations `001`–`007` in `supabase/migrations/` (and optionally `supabase/seed.sql`) in your Supabase SQL Editor.
4. Start the app with `npm run dev`.
5. Run verification checks with `npm run typecheck`, `npm test`, and `npm run build`.

## Security Notes

- Secrets live only in environment variables (`.env.local` / Vercel). Never commit real credentials or student CSV exports.
- The privileged Supabase service-role client is isolated via `server-only` and never imported by client components.
- All database tables enforce Row-Level Security (RLS).
