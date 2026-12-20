# Hospital Management System (HMS)

University project, 8-day deadline, one developer. Specs in /docs.

## Stack
MERN: MongoDB Atlas + Mongoose, Express, React (Vite) + MUI, Node.
Deploy: Netlify (client, with /api proxy to Render), Render (server).
Monorepo: /client and /server.

## Roles
admin, doctor, nurse, receptionist, lab, pharmacist, accountant.
Every API route must use authorize(...roles). Never rely on hiding UI only.

## Conventions
- Server layers: routes -> controllers -> services -> models.
- JWT in httpOnly cookie, bcrypt passwords, helmet, input validation.
- Reuse the generic CRUD helper for simple modules.
- Totals (billing) and stock changes are computed on the server only.
- Stock updates use atomic findOneAndUpdate with $inc.
- Only fake seed data. Never real patient data. Never commit .env.

## Working agreement
- Work on ONE phase at a time. Do not start the next phase.
- Propose a plan first, wait for approval, then implement.
- Do not add features outside the current phase's scope.
- After each phase: run the app, list what to test manually, then suggest a commit message.
- Ask me before adding new dependencies.

## Phases (from docs/HMS_8_Day_Development_Plan.pdf)
1 Foundation, auth, RBAC, first deploy
2 Departments, doctors, patients
3 Appointments
4 Medical records and prescriptions
5 Laboratory and pharmacy
6 Billing and dashboard
7 Reports, staff, audit log, role testing
8 Final deploy, docs, demo