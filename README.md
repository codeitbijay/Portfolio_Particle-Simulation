# Portfolio — Interactive Particle Simulation

Checkout the live link of this website: https://bijaypalportfolio.ai.studio/


**Note* Please do accept the cookies it helps me to track/trace who is actually visiting this website.**

An interactive, physics-driven particle simulation web application built for my personal portfolio. Designed with modern web technologies, featuring real-time rendering, backend server support, and Firebase integration.

---

## Tech Stack

- **Frontend:** TypeScript, React, Vite, HTML5 / CSS3
- **Runtime & Package Manager:** [Bun](https://bun.sh/)
- **Backend:** Node.js / Express (`server.ts`)
- **Database & Security:** Firebase Firestore (`firestore.rules`, `firebase-blueprint.json`)
- **Code Quality:** ESLint

---

## Project Structure

```text
Portfolio_Particle-Simulation/
├── public/                     # Static public assets
├── src/                        # Application source code & particle simulation logic
├── .env.example                # Environment variable template
├── bun.lock                    # Bun dependency lockfile
├── eslint.config.js            # ESLint configuration
├── firebase-applet-config.json # Firebase applet configuration
├── firebase-blueprint.json     # Firestore data schema & blueprint
├── firestore.rules             # Firestore security rules
├── firestore.rules.test.ts     # Automated tests for Firestore rules
├── index.html                  # Application entry point
├── metadata.json               # Project metadata
├── package.json                # Scripts and dependencies
├── security_spec.md            # Security architecture & specifications
├── server.ts                   # Custom backend server
├── tsconfig.json               # TypeScript configuration
└── vite.config.ts              # Vite bundler configuration
