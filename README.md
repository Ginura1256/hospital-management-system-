<div align="center">

# 🏥 Hospital Management System

A web app that runs a hospital's day: patients, appointments, consultations, lab, pharmacy, admissions and billing, each handled by the right staff role.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-6-007FFF?logo=mui&logoColor=white)

<img src="docs/screenshots/prescription-queue.png" alt="The pharmacy's prescription queue" width="900">

</div>

## What it does

- **Patients and appointments**: register patients, book visits, check them in
- **Consultations**: doctors record diagnoses and prescriptions, and order lab tests
- **Laboratory and pharmacy**: process test results, dispense medicines, track stock
- **Admissions**: assign beds, transfer and discharge patients
- **Billing**: one invoice per visit, built automatically, with payments and PDF receipts
- **Reports, staff and audit log**: for the administrator

Seven roles (admin, doctor, nurse, receptionist, lab, pharmacist, accountant) each see only what they need.

## Built with

React, Material UI, Node.js, Express and MongoDB.

## Run it locally

```bash
# server
cd server
npm install
cp .env.example .env    # add your MongoDB connection and a secret
npm run seed            # loads demo data
npm run dev

# client (in a second terminal)
cd client
npm install
npm run dev             # open http://localhost:5173
```

Sign in as `admin`, `doctor`, `nurse`, `receptionist`, `lab`, `pharmacist` or `accountant`, all with the password `Demo@1234`.

Deployment steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

<sub>University project. All patient and staff data is fictional.</sub>
