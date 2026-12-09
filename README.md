# MediSync frontend

Clinic software for doctors and patients: online booking, reception queue, consultation notes, prescriptions, video consultations and a patient portal.

This is the frontend only (tasks FE-001 to FE-038). Until the backend exists, a mock API runs inside the browser and fills the app with demo data, so every screen works end to end.

## Run it

You need Node 20 or newer.

```bash
corepack enable
pnpm install
cp .env.example .env
pnpm dev
```

Open http://localhost:5173.

No backend is needed. The mock API is built into the page, so every screen works with just `pnpm dev`, including after a hard reload or with DevTools open. If you ran an earlier copy, reload once and the old mock service worker removes itself.

Other scripts: `pnpm build`, `pnpm preview`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (unit tests).

### End-to-end tests

`pnpm e2e` runs the Playwright suite in `e2e/` against the dev server (it starts one if none is running). It uses your installed Google Chrome; set `PW_CHANNEL=` to use Playwright's own Chromium instead. It covers clinic onboarding, online booking with test payment, walk-in and queue, consultation with a PDF prescription, the patient portal, a two-tab video call with fake media, calendar reschedule, the admin-only inbox, and a responsive and accessibility check (axe) of 14 screens at 360, 768, 1280 and 1440 px. `pnpm e2e:ui` opens Playwright's test runner.

## Demo accounts

The sign-in page has one-click buttons for each demo account: Reception, Doctor, Admin and Super admin. Their details live in `src/mocks/seed.ts`.

- **Two-factor codes.** In demo mode the authenticator code is shown on screen.
- **First doctor sign-in.** The Doctor account has not set up two-factor yet, so its first sign-in walks through setup (QR code and backup codes).
- **Patient one-time codes.** Patient codes arrive in the **Message inbox** at `/dev/inbox`, which shows every WhatsApp, SMS and email the app would send. It shows one-time codes, so only an **Admin** can open it: sign in there with the Admin demo button. Keep it in its own tab, since each tab has its own sign-in.
- **Demo patient.** Use mobile `98000 00001` (Meera Iyer). Her son Aarav shares the number, which shows the family switcher.
- **Reset.** The Message inbox has a **Reset demo data** button. Today's appointments are rebuilt around the current time.

Each browser tab keeps its own sign-in. You can run reception, the doctor and a patient side by side in one browser, and changes show up live in the other tabs.

## Walkthrough

1. **Sign up a clinic** (`/`). Click *Start free trial*, set up two-factor, then complete the six onboarding steps: details, letterhead, doctors, weekly hours, reception invite, and the booking link with its QR code.
2. **Book as a patient** (`/c/sunrise`). Pick a doctor, a day and a slot (it is held for 10 minutes). Verify the mobile number with the one-time code from the inbox, add the patient's details and pay. Payment is a test-mode checkout, and no money moves.
3. **Reception** (`/clinic/reception`, Reception account). The new booking appears in *Upcoming*. Use *Check in* to give a token, *Walk-in* for patients without a booking, and *TV display* for the waiting-room screen. *Calendar* has day, week and month views; click an empty slot to book.
4. **Consultation** (Doctor account → *Start consultation*). Vitals calculate BMI automatically. Type a dose such as `1-0-1`, `BD` or `TDS`; `Alt+M` adds a medicine and `Ctrl+Enter` finishes. Finishing locks the notes and sends the prescription (see the inbox). The prescription is a real PDF (react-pdf) that you can download or print, in the clinic and in the patient portal. You can issue a revised version later.
5. **Video consultation.**
   - **Doctor:** in the Doctor tab, open Meera's video appointment (*Start video*).
   - **Patient:** in another tab, sign in at `/me` as Meera and press *Join call*.
   - **Before the call:** the patient runs a camera, microphone, speaker and network check, then waits in the waiting room.
   - **Admit:** the doctor admits the patient.
   - **In the call:** mute, camera and screen share for the doctor, plus chat and file sharing. The notes panel stays beside the video.
   - **No camera?** If no camera is available, either side can switch to a built-in test video.
6. **Patient portal** (`/me`). Upcoming and past appointments, *Join call* (opens 15 minutes before), prescriptions to view or print, reports to upload or open, family members, and data and consent requests.
7. **Admin pages.** Admin can use *Payments* (refunds, receipts, CSV), *Staff & doctors*, *Settings* (reminders, cancellation policy, feature flags), *Reports* and *Subscription*. The *Subscription* page has demo buttons for the trial, payment-failed and read-only banners. The Super admin account opens `/admin`, which shows clinics and call quality but no patient data.

## How it is built

- **Core stack:** Vite, React 19, TypeScript and React Router (SPA).
- **UI:** Tailwind CSS 4 with Radix primitives (shadcn-style components in `src/shared/ui`).
- **Data and forms:** TanStack Query for server data, React Hook Form with Zod for forms, and Zustand for the session and UI preferences.
- **Other libraries:** FullCalendar, Recharts and TanStack Table.
- **Mock backend:** MSW handlers in `src/mocks`, running inside the page by patching `fetch` and XHR (no service worker, so the browser can't skip it). The data is kept in `localStorage`, uploaded files in IndexedDB, and live updates travel between tabs on a `BroadcastChannel` (this stands in for Socket.IO).
- **Video:** a real WebRTC call between two tabs, with signalling over `BroadcastChannel`. It stands in for LiveKit, and the call screens keep the same flow: waiting room, admit, publish.
- **Folder layout:** `src/app` (router, providers), `src/pages`, `src/features`, `src/shared` (API client, UI kit, stores, helpers) and `src/mocks`.

### Privacy and security choices

- **Tokens:** the access token is kept in memory only. Refresh is a cookie on the real backend, and sessionStorage stands in for it in the mock.
- **Two-factor:** required for doctors and admins.
- **Auto-lock:** the screen locks after 15 minutes idle.
- **Role-based screens:** the UI shows what a role is allowed to see. Reception sees masked phone numbers and no clinical notes.
- **No patient data in URLs or titles:** patient search terms go in the request body, never the URL, and page titles never contain patient names.
- **Clean sign-out:** cached data is cleared on sign-out and lock.

## Switching to the real backend

Set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL` to the API's address. The screens call the same endpoints the mock implements, which are listed in `src/mocks/handlers/*`. Two pieces are stand-ins that will be replaced:

- **Video:** the BroadcastChannel video signalling becomes LiveKit (`src/features/video-call`).
- **Payments:** the test checkout becomes Razorpay (`src/features/booking/TestCheckout.tsx`).
