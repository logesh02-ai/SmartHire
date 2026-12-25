# SmartHire — Advanced Recruitment Platform

SmartHire is a full-stack multi-role recruitment platform connecting **Candidates**, **Recruiters**, and **Administrators** across 12 responsive webpages and end-to-end workflow connectors.

## Design System
- **Palette**: Primary `#4338CA`, Text `#111827`, Success `#059669`, Warning `#D97706`, Danger `#DC2626`, Surface `#F3F4F6`
- **Typography**: `Inter` (H1 36px, H2 22px, Body 16px, Caption 13px)
- **Layout**: 8px spacing grid, 8px border radius, `>= 44px` touch targets, single-column mobile layout with bottom-sheet job filters and collapsible navigation drawers.

## Pages & Connectors
### Public Pages
1. **Home (`frontend/index.html`)** — Hero search (`Job title` + `Location`) connecting directly to Job Listing pre-filled, Featured Jobs, and Popular Companies.
2. **Job Listing (`frontend/pages/jobs.html`)** — Dynamic search, salary/type/experience filters (desktop sidebar & mobile bottom sheet), sorting, and empty-state filter reset.
3. **Job Details (`frontend/pages/job-details.html`)** — Job description, experience, required skills, `Save job`, `See all openings`, and `Apply Now` (redirects unauthenticated visitors to Login and returns them to complete the application).
4. **Login & Registration (`frontend/pages/auth.html`)** — Candidate/Recruiter/Admin role login, account creation, forgot-password flow, inline field validation, and one-click demo access.

### Candidate Portal
5. **Candidate Dashboard (`frontend/pages/candidate-dashboard.html`)** — Live KPIs, profile completion meter pointing to missing sections, upcoming interviews modal, and skill/location-matched job recommendations.
6. **Candidate Profile (`frontend/pages/candidate-profile.html`)** — Personal/education/preference fields, interactive skill tag editor, and PDF resume upload (up to 2 MB) with View | Replace preview.
7. **Application Tracking (`frontend/pages/applications.html`)** — 5-stage progress stepper (`Applied → Under review → Shortlisted → Interview → Selected`) plus red `Rejected` state with `Find similar jobs` link.

### Recruiter Portal
8. **Recruiter Dashboard (`frontend/pages/recruiter-dashboard.html`)** — KPI cards, Chart.js bar charts (`Applicants per job`, `Hiring stages`), and live job status table.
9. **Post a Job (`frontend/pages/post-job.html`)** — Create job openings (`Pending` approval by Admin) or save & submit `Draft` jobs.
10. **Applicant Management (`frontend/pages/applicants.html`)** — Search/filter applicants, preview PDF resumes, shortlist, reject (with confirmation modal), and update hiring statuses (syncs immediately to candidate tracker).
11. **Interview Scheduling (`frontend/pages/interviews.html`)** — Schedule Video/Phone/In-person interviews with automatic time-slot clash warnings, plus Reschedule, Complete, and Cancel actions.

### Admin Portal
12. **Admin Dashboard (`frontend/pages/admin-dashboard.html`)** — Role-protected admin console for platform KPIs, approving/rejecting pending job posts, and editing/suspending/reviewing users and companies.

## Running Locally
```bash
npm start
```
Then open `http://localhost:3000` in your browser.

### Demo Credentials (password: `password123`)
- **Candidate**: `priya@smarthire.com`
- **Recruiter**: `recruiter@smarthire.com`
- **Admin**: `admin@smarthire.com`
