# Adssu Scholarship Test

Build a responsive, mobile-first web app called "ADSSU Scholarship Match": a Scholarship Eligibility Matching and Application Management System for Agusan del Sur State University (ADSSU).

This is a proposed student project. Include a small note in the footer: "Prototype for academic purposes. Scholarship data is sample data."

DESIGN

- Clean, modern, friendly UI for first-time users.

- ADSSU-inspired color theme: deep green primary, gold accent, white background.

- Use rounded cards, clear buttons, status badges, and a simple sidebar (desktop) or bottom nav (mobile).

BACKEND

- Use Supabase for authentication, database, and file storage.

- Two roles: "student" and "admin", with role-based access and Row Level Security so students can only see their own data.

PAGES

Public:

1. Landing page: hero section ("Find scholarships you qualify for"), how it works in 3 steps, and Login / Sign up buttons.

2. Login and Sign up (email + password, student ID number, full name).

Student side:

3. Student Dashboard: profile completion progress, number of matched scholarships, my applications summary, upcoming deadlines.

4. Profile page: GPA/general weighted average, year level, college/course, family monthly income bracket, residency, and checkboxes for PWD, indigenous person, working student, solo parent's child.

5. Scholarships page: list of all scholarships as cards. Each card shows an eligibility badge: "Eligible" (green), "Almost eligible" (yellow), or "Not eligible" (red) with the specific reason, such as "Requires GPA of 1.75 or better". Add filters and search.

6. Scholarship details page: description, provider, requirements, deadline, slots, and an "Apply" button (enabled only if eligible).

7. Application form: confirm details, upload required documents (PDF/JPG/PNG, max 5MB, with validation), then Save as Draft or Submit.

8. My Applications: a list with status badges and a status timeline per application. Statuses: Draft, Submitted, Under Review, Needs Revision, Approved, Rejected.

9. Notifications page for status changes and deadline reminders.

Admin side:

10. Admin Dashboard: total applicants, pending reviews, approved/rejected counts, and a chart of applicants per scholarship.

11. Manage Scholarships: add, edit, delete scholarships with eligibility rules (minimum GPA, maximum family income, allowed year levels, allowed courses, special categories), required documents, slots, and deadline.

12. Applications Review: table with filters (scholarship, status), a detail view to view uploaded documents, then approve, reject, or request revision with remarks.

ELIGIBILITY MATCHING LOGIC

Compare the student's profile against each scholarship's rules (GPA, income, year level, course, category). Return:

- Eligible: all rules met.

- Almost eligible: exactly one rule missed.

- Not eligible: two or more rules missed.

Always show which rules were met or missed.

DATA

- Seed the database with 6 sample scholarships (e.g., Academic Excellence Grant, Financial Assistance Grant, CHED-style Tulong Dunong sample, PWD Support Scholarship, Working Student Aid, Presidential Scholarship) and a sample admin account.

SECURITY

- Validate all inputs, restrict file access to the owner and admins, and add a short data privacy consent checkbox at sign-up referencing the Philippine Data Privacy Act.

Build the landing page, authentication, student profile, and scholarship list with eligibility badges first. I will ask for the remaining features in follow-up prompts.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://adssu-scholarship-test.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f5db2989-dfc4-5d3d-966d-7dddd3512ade).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
