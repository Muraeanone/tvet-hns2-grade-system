-- ============================================================================
-- TVET Hardware and Networking (HNS2) Grade Management System
-- Seed Data: Realistic initial academic structure, subjects & grading config
-- ============================================================================

-- System Settings
INSERT INTO public.system_settings (key, value) VALUES
  ('institution_info', '{"institution": "TVET Technical Institute", "department": "Hardware and Networking (HNS2)", "academic_motto": "Skills for Precision & Innovation"}'::jsonb),
  ('results_visible_to_students', '{"enabled": true}'::jsonb),
  ('lecturer_direct_publish', '{"enabled": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Levels
INSERT INTO public.levels (id, code, name) VALUES
  ('11111111-1111-1111-1111-111111111102', 'HNS2', 'Level 2 - Hardware and Networking')
ON CONFLICT (code) DO NOTHING;

-- Academic Year
INSERT INTO public.academic_years (id, name, start_date, end_date, is_current) VALUES
  ('22222222-2222-2222-2222-222222222201', '2025/2026', '2025-09-01', '2026-06-30', true)
ON CONFLICT (name) DO NOTHING;

-- Semesters
INSERT INTO public.semesters (id, academic_year_id, name, is_current, results_visible_to_students) VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Semester 1', true, true),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'Semester 2', false, true)
ON CONFLICT (academic_year_id, name) DO NOTHING;

-- Classes
INSERT INTO public.classes (id, name, level_id, academic_year_id) VALUES
  ('44444444-4444-4444-4444-444444444401', 'HNS2-A', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201'),
  ('44444444-4444-4444-4444-444444444402', 'HNS2-B', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201')
ON CONFLICT (name, academic_year_id) DO NOTHING;

-- Subjects / Modules for HNS2
INSERT INTO public.subjects (id, code, name, level_id, credit_hours) VALUES
  ('55555555-5555-5555-5555-555555555501', 'HNS201', 'Computer Hardware Maintenance & Repair', '11111111-1111-1111-1111-111111111102', 4),
  ('55555555-5555-5555-5555-555555555502', 'HNS202', 'Network Fundamentals & Structured Cabling', '11111111-1111-1111-1111-111111111102', 4),
  ('55555555-5555-5555-5555-555555555503', 'HNS203', 'Operating Systems Installation & Administration', '11111111-1111-1111-1111-111111111102', 3),
  ('55555555-5555-5555-5555-555555555504', 'HNS204', 'Routing, Switching & Troubleshooting', '11111111-1111-1111-1111-111111111102', 4),
  ('55555555-5555-5555-5555-555555555505', 'HNS205', 'IT Security & System Diagnostics', '11111111-1111-1111-1111-111111111102', 3)
ON CONFLICT (code) DO NOTHING;

-- Default Grading Configuration for HNS2 Semester 1
INSERT INTO public.grading_configs (id, name, semester_id, level_id, pass_mark_total, is_active) VALUES
  ('66666666-6666-6666-6666-666666666601', 'HNS2 Standard Grading 2025/2026 S1', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111102', 50.00, true)
ON CONFLICT (semester_id, level_id, name) DO NOTHING;

-- Assessment Weights (Total = 100%)
INSERT INTO public.assessment_configs (id, grading_config_id, assessment_type, title, max_marks, weight_percentage) VALUES
  ('77777777-7777-7777-7777-777777777701', '66666666-6666-6666-6666-666666666601', 'class_test', 'Class Tests', 20.00, 10.00),
  ('77777777-7777-7777-7777-777777777702', '66666666-6666-6666-6666-666666666601', 'assignment', 'Assignments', 20.00, 10.00),
  ('77777777-7777-7777-7777-777777777703', '66666666-6666-6666-6666-666666666601', 'quiz', 'Quizzes', 10.00, 5.00),
  ('77777777-7777-7777-7777-777777777704', '66666666-6666-6666-6666-666666666601', 'midterm', 'Midterm Exam', 50.00, 20.00),
  ('77777777-7777-7777-7777-777777777705', '66666666-6666-6666-6666-666666666601', 'practical', 'Practical Exam', 50.00, 25.00),
  ('77777777-7777-7777-7777-777777777706', '66666666-6666-6666-6666-666666666601', 'final', 'Final Exam', 100.00, 30.00)
ON CONFLICT DO NOTHING;

-- Letter Grade Scales
INSERT INTO public.grade_scales (grading_config_id, letter_grade, min_percentage, max_percentage, status_label) VALUES
  ('66666666-6666-6666-6666-666666666601', 'A',  85.00, 100.00, 'Pass'),
  ('66666666-6666-6666-6666-666666666601', 'B+', 75.00, 84.99,  'Pass'),
  ('66666666-6666-6666-6666-666666666601', 'B',  65.00, 74.99,  'Pass'),
  ('66666666-6666-6666-6666-666666666601', 'C',  50.00, 64.99,  'Pass'),
  ('66666666-6666-6666-6666-666666666601', 'F',  0.00,  49.99,  'Fail')
ON CONFLICT DO NOTHING;
