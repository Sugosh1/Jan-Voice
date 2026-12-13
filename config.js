/**
 * ============================================================================
 * JAN VOICE — Configuration File
 * ============================================================================
 * SETUP INSTRUCTIONS:
 * 1. Create a free Supabase project at https://supabase.com
 * 2. Run the SQL script in `supabase_setup.sql` inside Supabase -> SQL Editor.
 * 3. Copy your Project URL and `anon` public key from:
 *    Supabase Dashboard -> Project Settings -> API
 *    and paste them below.
 * 4. Create a free EmailJS account at https://www.emailjs.com
 *    - Add an Email Service (e.g., Gmail) and copy EMAILJS_SERVICE_ID.
 *    - Create two templates:
 *      a) Registration Confirmation Template (variables: to_email, citizen_name,
 *         complaint_code, service_type, description, submitted_date, portal_url)
 *      b) Status Update Template (variables: to_email, citizen_name,
 *         complaint_code, status, assigned_officer, resolution_notes, portal_url)
 *    - Paste your Public Key, Service ID, and Template IDs below.
 * ============================================================================
 */

window.JAN_VOICE_CONFIG = {
  // Supabase Credentials
  SUPABASE_URL: 'https://xuzckuluhuootriexnfw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Jk5YImyqb0O1zV34Bg_DMg_P9_u-NdL',

  // EmailJS Credentials
  EMAILJS_PUBLIC_KEY: 'iEzb6WAe-fVGq9oje',
  EMAILJS_SERVICE_ID: 'service_amtnkpr',
  EMAILJS_REGISTRATION_TEMPLATE_ID: 'template_7da0rzg',
  EMAILJS_STATUS_TEMPLATE_ID: 'template_v05lwy8',

  // Admin Portal Demo Credentials
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'admin123'
};
