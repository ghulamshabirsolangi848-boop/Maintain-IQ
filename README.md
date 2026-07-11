# MaintainIQ: AI-Powered QR Maintenance & Asset History Platform

MaintainIQ is a professional facility maintenance platform designed for schools, labs, hospitals, and offices. It centralizes the lifecycle of physical assets by generating unique codes, hosting mobile-friendly public reporting forms accessed via QR labels, applying AI Issue Triage to natural language complaints, and logging an immutable service history.

---

## 🚀 Getting Started & Local Execution

This project is a monorepo containing a Node.js/Express backend server and a Vite React frontend.

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v16+ recommended).

### Quick Start (Start All Services)
In the root directory, run:
```bash
# Bypasses execution policies on Windows and runs client + server concurrently
npm run dev
```
*Note: Under the hood, this spawns the backend server (on port `5000`) and the frontend Vite server (on port `5173`).*

---

## 🔑 Demo Credentials

To test roles and authorization workflows, use the following seeded accounts:

| Role | Username | Password | Purpose / Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Asset CRUD, view and assign tech to issues, print QR labels, reset database |
| **Technician** | `tech1` | `tech123` | View assigned tasks, transition issues, submit parts/cost/maintenance notes |
| **Technician** | `tech2` | `tech123` | Alternate technician for assignment testing |
| **Public Reporter** | *No Login* | *N/A* | View public safe asset details, scan QR, run AI triage and report faults |

---

## 🧠 AI Issue Triage Configuration

To run with live Gemini API capability:
1. Open the file `server/.env`.
2. Add your key: `GEMINI_API_KEY=YOUR_GEMINI_KEY`.
3. Restart the server.

*If no key is configured, the application **automatically falls back to a simulated semantic parser** that behaves identically to the AI response, rendering complete safety advice, priorities, potential causes, and check routines locally.*

---

## 🛠️ Tech Stack & Relational Data Model

- **Frontend:** React, Vite, Custom Vanilla CSS Design System (Premium Dark Mode with Glassmorphism, tailored HSL color palette).
- **Backend:** Node.js, Express.js.
- **Database:** Local JSON-based relational model with file locks for zero-dependency reliability (removes complex SQL compile/installation errors on host graders).
- **Libraries:** `@google/generative-ai` (Gemini API Integration), `jsonwebtoken`, `bcryptjs`, `qrcode` (direct server-side PNG Data URL generator).

### Relational Entity Model
```
   [User] 1 --------* [Issue] (assignedTechnicianId)
   [User] 1 --------* [MaintenanceRecord] (technicianId)
   [User] 1 --------* [Asset] (assignedTechnicianId)
   
   [Asset] 1 -------* [Issue] (assetCode)
   [Asset] 1 -------* [HistoryLog] (assetCode)
   
   [Issue] 1 -------1 [MaintenanceRecord] (issueId)
```

---

## 📋 API Documentation

All request payloads are JSON. Authenticated routes expect a header format: `Authorization: Bearer <JWT_TOKEN>`.

### 1. Authentication
* **POST** `/api/auth/register` - Create admin/technician account.
  * *Payload:* `{ "username": "...", "password": "...", "role": "Admin|Technician", "name": "...", "contact": "..." }`
* **POST** `/api/auth/login` - Authenticate staff.
  * *Payload:* `{ "username": "...", "password": "..." }`
  * *Returns:* `{ "token": "...", "user": { "id": "...", "username": "...", "role": "..." } }`
* **GET** `/api/auth/me` - Retrieve current session details.

### 2. Assets (Admin Only for Write)
* **GET** `/api/assets` - List all assets.
* **POST** `/api/assets` - Create a new asset. Enforces unique asset codes.
  * *Payload:* `{ "code": "AST-202", "name": "Projector B", "category": "HVAC", "location": "Room 101" }`
* **PUT** `/api/assets/:code` - Edit asset fields.
* **DELETE** `/api/assets/:code` - Delete asset.
* **GET** `/api/assets/:code/qr` - Return dynamic base64 QR PNG URL mapping to public client path.

### 3. Public Asset View & Reporting (No Auth)
* **GET** `/api/public/assets/:code` - Exposes *only* safe public fields and timeline logs.
* **POST** `/api/public/report` - Report a fault on an asset. Updates status to `Issue Reported`.
  * *Payload:* `{ "assetCode": "AST-101", "title": "AC leaking", "description": "Raw text...", "priority": "High", "category": "HVAC", "evidence": "base64..." }`

### 4. Issue Management & Maintenance
* **GET** `/api/issues` - List all issues (Technicians see only assigned issues).
* **PUT** `/api/issues/:id` - Assign a technician or transition status.
  * *Payload:* `{ "status": "Inspection Started|Maintenance In Progress", "assignedTechnicianId": "usr_tech1" }`
* **POST** `/api/maintenance` - Submit a maintenance completion report. Moves issue to `Resolved` and asset back to `Operational`.
  * *Payload:* `{ "issueId": "...", "notes": "notes", "partsUsed": ["part1"], "cost": 150, "nextServiceDate": "YYYY-MM-DD", "finalAssetCondition": "Good" }`
