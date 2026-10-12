# IskolarHub / Iskolarium Platform Implementation Plan

## 1. Status, goal, and success criteria
**Status:** Ready for implementation.
**Goal:** Build a comprehensive scholarship platform where students can match with scholarships, track applications, and engage in a community, while providing admins with a dashboard to manage users, listings, and monitor platform engagement.
**Success Criteria:**
* Students can successfully register, create profiles, and receive accurate scholarship matches[cite: 1, 3].
* Students can track requirements via dynamic checklists and opt-in to automated deadline reminders[cite: 1, 2, 7, 8].
* Students can interact via public forums and private messages with complete anonymity options[cite: 2, 6, 8].
* Admins can view engagement metrics, moderate users, and manage scholarships using a draft/publish workflow[cite: 3].

## 2. Scope
**Included:**
* Student authentication and comprehensive profile management[cite: 1, 6].
* Smart matching algorithm comparing `StudentProfile` and `MatchCriteria`[cite: 1, 6, 7].
* Dynamic application tracking (`ApplicationTracker`, `ChecklistItem`)[cite: 1, 6, 7].
* Automated background deadline tracking and notifications (`Reminder`)[cite: 2, 6, 8].
* Community forums (`ForumPost`, `Comment`) with upvoting, "Resolved" status, and anonymous routing[cite: 2, 6, 8, 9].
* Private messaging system (`PrivateMessage`) with anonymity[cite: 2, 6].
* Admin dashboard for platform metrics (users, listings, tracking counts, forum activity).
* Admin scholarship management with Draft/Publish states.
* Admin basic user moderation (view, status check, ban/deactivate)[cite: 3].

**Excluded:**
* Complex demographic analytics or automated identity verification.
* In-app scholarship application submission (platform routes to external `ApplicationLink`)[cite: 6].

## 3. Decisions and rationale
* **Admin Dashboard Metrics (User-confirmed):** Engagement & Tracking Metrics. Rationale: Provides a balanced view of system health and core user engagement without overcomplicating the initial analytics dashboard.
* **User Management Scope (User-confirmed):** Basic Moderation. Rationale: Enables necessary community safety controls (banning/deactivating) without the overhead of full identity management in the first release.
* **Scholarship Management Workflow (User-confirmed):** Draft & Publish Workflow. Rationale: Adding a simple status toggle prevents unfinished listings from matching with students prematurely.
* **Tech Stack Selection (User-confirmed):** Next.js (App Router, SQLite via Prisma, Tailwind CSS). Rationale: A unified full-stack React app offers rapid development since the frontend, admin dashboard, and backend APIs live in one repository.

## 4. Implementation plan
* **User Flow:** Students register, complete their `StudentProfile`, and view their matched `Scholarship` list based on their GWA, University, Program, and City[cite: 1, 6, 7]. They select a scholarship to track, updating `ChecklistItem` booleans to calculate a `ProgressPercentage`[cite: 6, 7]. Admins log in to a separate view to monitor dashboard counts and toggle scholarship statuses from Draft to Published.
* **Data/State:** Core models will map exactly to the provided class diagrams: `UserAccount`, `StudentProfile`, `Scholarship`, `MatchCriteria`, `ApplicationTracker`, `ChecklistItem`, `Reminder`, `ForumPost`, `Comment`, and `PrivateMessage`[cite: 6].
* **Technical Approach:**
  * Next.js App Router for frontend UI and backend API routes[cite: 10].
  * SQLite database with Prisma ORM for structured queries and type-safe data relationships[cite: 6, 7, 10].
  * Tailwind CSS for styling[cite: 10].
  * External cron triggers (e.g., Vercel Cron) calling a Next.js API route to run daily checks on `Scholarship DeadlineDate` against `Reminder` records[cite: 6, 8].
  * Cloud storage integration for `ForumPost` image uploads[cite: 8].
  * Authorization middleware to mask `AuthorID` or `SenderID` when `IsAnonymous` is true[cite: 3, 6, 8].

## 5. Phase-by-phase roadmap

### Phase 1: Authentication & Admin Core
**Outcome:** System can authenticate users and admins can manage the scholarship database.
**Prerequisites:** Database and Next.js project repository initialized.
* [x] Implement `UserAccount` schema via Prisma with Role (Admin/Student) and Status fields[cite: 6].
* [x] Build authentication flows (Register/Log in)[cite: 1, 4].
* [x] Implement `Scholarship` and `MatchCriteria` schemas with a Draft/Publish status[cite: 6].
* [x] Build Admin CRUD interface for scholarships.
**Acceptance Checks:** Admins can securely log in, create a scholarship, save it as a draft, and publish it.

### Phase 2: Profiles & Smart Matching
**Outcome:** Students can set up profiles and automatically see eligible scholarships.
**Prerequisites:** Phase 1 completed (published scholarships exist).
* [x] Implement `StudentProfile` schema (GWA, University, Program, City, IncomeBracket)[cite: 6].
* [x] Build Student Profile creation/edit UI[cite: 1, 4].
* [x] Develop matching logic in Next.js comparing `StudentProfile` against `MatchCriteria`[cite: 1, 6, 7].
* [x] Build frontend view to display matched scholarships and filter out expired deadlines[cite: 7].
**Acceptance Checks:** A student with matching criteria sees a specific published scholarship; a student without matching criteria does not.

### Phase 3: Application Tracking & Reminders
**Outcome:** Students can manage their application checklists and receive deadline alerts.
**Prerequisites:** Phase 2 completed.
* [x] Implement `ApplicationTracker` and `ChecklistItem` schemas[cite: 6].
* [x] Build UI to "save/track" a scholarship and toggle individual checklist items[cite: 4, 7].
* [x] Implement automatic `ProgressPercentage` recalculation via API routes[cite: 3, 7].
* [x] Implement `Reminder` schema and configure an external cron trigger for daily deadline tracking[cite: 6, 8].
**Acceptance Checks:** Toggling a checklist item immediately updates the frontend visual progress bar[cite: 7]. A reminder API route triggers successfully on a test notification date[cite: 8].

### Phase 4: Community & Admin Dashboard
**Outcome:** Users can interact via forums/messages, and admins have full platform visibility.
**Prerequisites:** Phase 1 completed.
* [x] Implement `ForumPost`, `Comment`, and `PrivateMessage` schemas[cite: 6].
* [x] Build community feed with upvoting, comments, and "Mark as Resolved" actions[cite: 2, 5, 9].
* [x] Implement anonymity logic to mask user identities for routing posts and messages[cite: 3, 8].
* [x] Build Admin Dashboard UI tracking total users, active listings, tracked applications, and forum counts.
* [x] Build Admin UI for basic user moderation (view details, ban/deactivate).
**Acceptance Checks:** A student can post anonymously and apply a visual "Resolved" badge[cite: 8, 9]. The Admin dashboard accurately reflects the new post and active user counts.

### Phase 5: Private Messaging & Platform Integration
**Outcome:** Students can send secure peer messages with anonymity, completing all scoped features.
**Prerequisites:** Phase 4 completed.
* [x] Implement `PrivateMessage` API routes for Inbox, Sent box, and Compose.
* [x] Implement authorization and author masking logic (`Anonymous Iskolar`) on direct messages.
* [x] Build full-page Private Messaging UI (`/messages`) with tabbed inbox/sent and compose modal.
* [x] Integrate global navigation bar with direct links to all modules (`Browse Scholarships`, `Community Forum`, `Track Applications`, `Messages`, `My Profile`, `Admin Dashboard`).
**Acceptance Checks:** A student can send an anonymous message to another user by email, and the recipient sees the message with sender identity masked.

## 6. Dependencies, remaining uncertainties, and next step
* **Dependencies:** Cloud storage bucket for binary file uploads (optional enhancement for user attachments).
* **Platform Status:** All 5 phases implemented and verified. Production build passes cleanly (`npm run build`).