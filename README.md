# Jan Voice — Gram Panchayat Grievance Redressal Portal

A lightweight, static web application for registering, verifying, and tracking village-level civic complaints (water supply, roads & drainage, street lights, sanitation, and public health), backed by Supabase and EmailJS.

---

## 1. Project Overview

**Jan Voice** is an online civic grievance portal built for citizens and Gram Panchayat staff. It replaces manual, paper-based complaint registers with a transparent digital workflow where citizens can submit issues with photo evidence, verify their email via a 6-digit OTP, and track resolution progress in real time.

---

## 2. Features

- **Complaint Registration (`Make a Complaint`)**: Collects citizen name, 10-digit mobile number, mandatory email address, service category, problem description, and photo evidence.
- **Client-Side Image Compression**: Compresses uploaded problem and repair photos in the browser using HTML5 `<canvas>` (max width `1024px`, JPEG quality `0.75`) before uploading to Supabase Storage.
- **6-Digit Email OTP Verification**: Gates final submission behind an inline 6-digit OTP sent via EmailJS (5-minute expiry, 3-attempt limit, 60-second resend cooldown, and an option to change the email).
- **Unique Complaint ID & Printable Receipt**: Generates a unique tracking ID (`JV-2026-XXXX`) and displays an Official Acknowledgement Receipt with one-click **Copy ID** and **Print Acknowledgement** support.
- **Live Complaint Tracking (`Track a Complaint`)**: Lets citizens look up any complaint by ID and view a 4-stage progress stepper (`Pending` -> `In Progress` -> `Work Completed` -> `Issue Resolved`), assigned officer name, and after-repair proof.
- **Not Me / Request Removal**: Allows a citizen to flag an unauthorized or mistaken complaint for administrator removal after verifying their registered email address.
- **Admin Dashboard**: Provides live metrics, Supabase Realtime updates across devices, status/search filters, field personnel directory, officer assignment (`Assign & Start`), proof review (`Review Proof & Mark Resolved`), automated status-update emails, `mailto:` citizen messaging, and record deletion.
- **Field Personnel Portal**: Dedicated view for department officers to inspect their active assignment and submit a completion report with an after-repair photo and optional supporting document.
- **Mobile-Responsive UI**: Adapts header controls, scrollable filter tabs, touch-friendly inputs, and a vertical tracking stepper for phone screens.

---

## 3. Tech Stack

| Tool / Service | Role |
| :--- | :--- |
| **HTML5, CSS3, Vanilla JavaScript** | Static frontend UI, form validation, OTP state, and `<canvas>` image compression |
| **Supabase (PostgreSQL)** | Stores `complaints` and `field_personnel` records |
| **Supabase Storage** | Public buckets (`complaint-photos` and `resolution-proofs`) for uploaded images and documents |
| **Supabase Realtime** | Live database sync for new complaints, status changes, and personnel availability |
| **EmailJS** | Client-side delivery of 6-digit registration OTPs and status update notifications |
| **GitHub Pages** | Static site hosting directly from the repository |

---

## 4. How It Works

1. **Submit & Verify Email**: A citizen fills out the complaint form, attaches a photo, and clicks **Verify Email & Proceed**. The app validates the inputs and sends a 6-digit OTP to their email via EmailJS.
2. **Confirm & Save**: Once the citizen enters the valid OTP, the photo is compressed and uploaded to Supabase Storage, the complaint is saved to PostgreSQL with a `JV-2026-XXXX` ID, and a printable acknowledgement receipt appears on screen.
3. **Track & Manage**: Citizens can check live progress anytime on the **Track a Complaint** page (or request removal if they did not submit it). Administrators see new complaints appear live, assign an available field officer, and send automated status emails.
4. **Field Resolution**: The assigned officer logs into the **Field Personnel** portal, uploads an after-repair photo and resolution notes (`Work Completed`), and the administrator verifies the proof to mark the case `Issue Resolved`.

---

## 5. Project Structure

```text
gram-panchayat-portal/
├── index.html          # Single-page markup for all citizen, admin, and field views + modals
├── styles.css          # Civic color palette, responsive mobile layouts, and @media print rules
├── app.js              # Form validation, OTP flow, canvas compression, Supabase & EmailJS logic
├── config.js           # Configuration placeholders for Supabase, EmailJS, and demo admin login
└── supabase_setup.sql  # SQL schema, RLS policies, Realtime setup, storage buckets, and seed data
```

---

## 6. Local Setup

1. **Set up Supabase**:
   - Create a project at [supabase.com](https://supabase.com).
   - Open the **SQL Editor** and run the contents of `supabase_setup.sql` to create the tables, storage buckets, Realtime publication, and sample field personnel.
   - Copy your **Project URL** and **Anon Public Key** from **Project Settings -> API**.

2. **Set up EmailJS**:
   - Create an account at [emailjs.com](https://www.emailjs.com) and connect an email service.
   - Create two templates:
     - **OTP / Registration Template**: uses `{{to_email}}`, `{{citizen_name}}`, `{{otp_code}}`, `{{complaint_id}}`, `{{service_type}}`, and `{{description}}`.
     - **Status Update Template**: uses `{{to_email}}`, `{{citizen_name}}`, `{{complaint_id}}`, `{{status_title}}`, and `{{status_message}}`.

3. **Configure `config.js`**:
   - Open `config.js` and replace the placeholder values with your own keys (do not commit real production secrets if your repo is public):

   ```javascript
   window.JAN_VOICE_CONFIG = {
     SUPABASE_URL: 'YOUR_SUPABASE_URL',
     SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_KEY',
     EMAILJS_PUBLIC_KEY: 'YOUR_EMAILJS_PUBLIC_KEY',
     EMAILJS_SERVICE_ID: 'YOUR_EMAILJS_SERVICE_ID',
     EMAILJS_REGISTRATION_TEMPLATE_ID: 'YOUR_EMAILJS_REGISTRATION_TEMPLATE_ID',
     EMAILJS_STATUS_TEMPLATE_ID: 'YOUR_EMAILJS_STATUS_TEMPLATE_ID',
     ADMIN_USERNAME: 'YOUR_ADMIN_USERNAME',
     ADMIN_PASSWORD: 'YOUR_ADMIN_PASSWORD'
   };
   ```

4. **Run Locally**:
   - Serve the folder with any static server (for example, `npx serve .` or VS Code Live Server) and open the local URL in your browser.

---

## 7. Planned / Future Scope

- **Production Authentication**: Replace demo staff/admin credentials and open anon RLS policies with Supabase Auth and role-based access control.
- **SMS / WhatsApp Alerts**: Optional mobile messaging alongside email notifications for citizens without regular email access.
- **Multilingual Support**: Regional language toggle for village citizens.
- **Analytics & Reports**: Exportable monthly grievance summaries (CSV/PDF) by ward and service category.
