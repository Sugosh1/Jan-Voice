/**
 * ============================================================================
 * JAN VOICE — Gram Panchayat Grievance Redressal Portal (Full-Stack Edition)
 * Supabase (PostgreSQL + Storage + Realtime) + EmailJS + Canvas Compression
 * ============================================================================
 */

(function () {
  'use strict';

  const cfg = window.JAN_VOICE_CONFIG || {};
  const ADMIN_SESSION_KEY = 'jan_voice_admin_session_v1';
  const FIELD_SESSION_KEY = 'jan_voice_field_session_v1';

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];
  const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
  const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB before compression

  // Backend clients
  let supabaseClient = null;
  let realtimeChannel = null;
  let isBackendConfigured = false;
  let isEmailConfigured = false;

  // Application State
  let complaints = [];
  let fieldPersonnel = [];
  let adminFilter = 'All';
  let adminSearchQuery = '';
  let activeAdminPanel = 'complaints'; // 'complaints' | 'personnel'
  let currentTrackedComplaint = null;
  let pendingDeleteComplaint = null;
  let lastSubmittedComplaint = null;

  // Uploaded file references
  let selectedComplaintPhotoFile = null;
  let selectedResolutionPhotoFile = null;
  let selectedResolutionDocFile = null;
  let toastTimeout = null;

  // Scoped In-Memory OTP Session (clears on refresh)
  let otpSession = null;
  let otpCooldownInterval = null;

  // --------------------------------------------------------------------------
  // DOM REFERENCES
  // --------------------------------------------------------------------------
  const views = {
    home: document.getElementById('view-home'),
    complaint: document.getElementById('view-complaint'),
    confirmation: document.getElementById('view-confirmation'),
    track: document.getElementById('view-track'),
    admin: document.getElementById('view-admin'),
    field: document.getElementById('view-field')
  };

  const brandHomeBtn = document.getElementById('brandHomeBtn');
  const navHomeBtn = document.getElementById('navHomeBtn');
  const headerAdminBtn = document.getElementById('headerAdminBtn');
  const headerAdminBtnLabel = document.getElementById('headerAdminBtnLabel');
  const configWarningBanner = document.getElementById('configWarningBanner');

  // Homepage
  const goToComplaintBtn = document.getElementById('goToComplaintBtn');
  const goToTrackBtn = document.getElementById('goToTrackBtn');

  // Make a Complaint Form
  const complaintForm = document.getElementById('complaintForm');
  const fullNameInput = document.getElementById('fullName');
  const contactNumberInput = document.getElementById('contactNumber');
  const citizenEmailInput = document.getElementById('citizenEmail');
  const serviceTypeInput = document.getElementById('serviceType');
  const problemDescriptionInput = document.getElementById('problemDescription');
  const descCharCounter = document.getElementById('descCharCounter');
  const photoEvidenceInput = document.getElementById('photoEvidence');
  const uploadDropZone = document.getElementById('uploadDropZone');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const uploadPreviewContainer = document.getElementById('uploadPreviewContainer');
  const photoPreviewImg = document.getElementById('photoPreviewImg');
  const photoFileName = document.getElementById('photoFileName');
  const removePhotoBtn = document.getElementById('removePhotoBtn');
  const complaintSubmitActions = document.getElementById('complaintSubmitActions');
  const submitComplaintBtn = document.getElementById('submitComplaintBtn');
  const submitComplaintBtnLabel = document.getElementById('submitComplaintBtnLabel');

  // Inline OTP Verification Elements
  const otpVerificationCard = document.getElementById('otpVerificationCard');
  const otpTargetEmailDisplay = document.getElementById('otpTargetEmailDisplay');
  const otpInlineError = document.getElementById('otpInlineError');
  const otpInlineErrorMsg = document.getElementById('otpInlineErrorMsg');
  const otpCodeInput = document.getElementById('otpCodeInput');
  const verifyOtpSubmitBtn = document.getElementById('verifyOtpSubmitBtn');
  const verifyOtpSubmitBtnLabel = document.getElementById('verifyOtpSubmitBtnLabel');
  const resendOtpBtn = document.getElementById('resendOtpBtn');
  const changeEmailBtn = document.getElementById('changeEmailBtn');

  // Confirmation View
  const generatedComplaintIdEl = document.getElementById('generatedComplaintId');
  const ackCitizenName = document.getElementById('ackCitizenName');
  const ackCitizenEmail = document.getElementById('ackCitizenEmail');
  const ackServiceType = document.getElementById('ackServiceType');
  const ackSubmittedDate = document.getElementById('ackSubmittedDate');
  const copyIdBtn = document.getElementById('copyIdBtn');
  const copyIdBtnText = document.getElementById('copyIdBtnText');
  const printAckBtn = document.getElementById('printAckBtn');
  const trackGeneratedBtn = document.getElementById('trackGeneratedBtn');

  // Track View
  const trackForm = document.getElementById('trackForm');
  const trackIdInput = document.getElementById('trackIdInput');
  const trackErrorBanner = document.getElementById('trackErrorBanner');
  const trackErrorMessage = document.getElementById('trackErrorMessage');
  const trackResultCard = document.getElementById('trackResultCard');
  const resComplaintId = document.getElementById('resComplaintId');
  const resSubmittedDate = document.getElementById('resSubmittedDate');
  const resStatusBadge = document.getElementById('resStatusBadge');
  const resRemovalBadge = document.getElementById('resRemovalBadge');
  const trackRemovalBanner = document.getElementById('trackRemovalBanner');
  const resApplicantName = document.getElementById('resApplicantName');
  const resContact = document.getElementById('resContact');
  const resCategory = document.getElementById('resCategory');
  const resAssignedOfficer = document.getElementById('resAssignedOfficer');
  const resDescription = document.getElementById('resDescription');
  const resPhotoThumb = document.getElementById('resPhotoThumb');
  const resViewPhotoBtn = document.getElementById('resViewPhotoBtn');
  const resResolutionBlock = document.getElementById('resResolutionBlock');
  const resResolutionDesc = document.getElementById('resResolutionDesc');
  const resResolutionPhotoWrap = document.getElementById('resResolutionPhotoWrap');
  const resResolutionPhotoThumb = document.getElementById('resResolutionPhotoThumb');
  const resViewResolutionPhotoBtn = document.getElementById('resViewResolutionPhotoBtn');
  const resResolutionDocWrap = document.getElementById('resResolutionDocWrap');
  const resResolutionDocLink = document.getElementById('resResolutionDocLink');
  const trackRemovalActionRow = document.getElementById('trackRemovalActionRow');
  const requestRemovalBtn = document.getElementById('requestRemovalBtn');

  const stepPending = document.getElementById('step-pending');
  const stepProgress = document.getElementById('step-progress');
  const stepCompleted = document.getElementById('step-completed');
  const stepResolved = document.getElementById('step-resolved');
  const line1 = document.getElementById('line-1');
  const line2 = document.getElementById('line-2');
  const line3 = document.getElementById('line-3');

  // Admin Dashboard
  const adminLogoutBtn = document.getElementById('adminLogoutBtn');
  const metricTotal = document.getElementById('metricTotal');
  const metricPending = document.getElementById('metricPending');
  const metricProgress = document.getElementById('metricProgress');
  const metricCompleted = document.getElementById('metricCompleted');
  const metricResolved = document.getElementById('metricResolved');
  const adminPanelTabComplaints = document.getElementById('adminPanelTabComplaints');
  const adminPanelTabPersonnel = document.getElementById('adminPanelTabPersonnel');
  const adminPanelComplaints = document.getElementById('adminPanelComplaints');
  const adminPanelPersonnel = document.getElementById('adminPanelPersonnel');
  const personnelCountBadge = document.getElementById('personnelCountBadge');
  const adminSearchInput = document.getElementById('adminSearchInput');
  const adminComplaintsList = document.getElementById('adminComplaintsList');
  const adminEmptyState = document.getElementById('adminEmptyState');
  const adminPersonnelGrid = document.getElementById('adminPersonnelGrid');

  // Field Personnel Portal
  const fieldLogoutBtn = document.getElementById('fieldLogoutBtn');
  const fieldStatusBadge = document.getElementById('fieldStatusBadge');
  const fieldOfficerName = document.getElementById('fieldOfficerName');
  const fieldOfficerCode = document.getElementById('fieldOfficerCode');
  const fieldOfficerDept = document.getElementById('fieldOfficerDept');
  const fieldOfficerCodeDetail = document.getElementById('fieldOfficerCodeDetail');
  const fieldOfficerEmail = document.getElementById('fieldOfficerEmail');
  const fieldActiveCode = document.getElementById('fieldActiveCode');
  const fieldActiveTaskContainer = document.getElementById('fieldActiveTaskContainer');
  const fieldCompletedTasksList = document.getElementById('fieldCompletedTasksList');

  // Staff / Admin Login Modal
  const staffLoginModal = document.getElementById('staffLoginModal');
  const closeLoginModalBtn = document.getElementById('closeLoginModalBtn');
  const loginTabAdmin = document.getElementById('loginTabAdmin');
  const loginTabField = document.getElementById('loginTabField');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminUsernameInput = document.getElementById('adminUsername');
  const adminPasswordInput = document.getElementById('adminPassword');
  const loginErrorBanner = document.getElementById('loginErrorBanner');
  const quickFillAdminBtn = document.getElementById('quickFillAdminBtn');

  const fieldLoginForm = document.getElementById('fieldLoginForm');
  const fieldLoginIdentifier = document.getElementById('fieldLoginIdentifier');
  const fieldLoginPassword = document.getElementById('fieldLoginPassword');
  const fieldLoginErrorBanner = document.getElementById('fieldLoginErrorBanner');
  const fieldLoginErrorMsg = document.getElementById('fieldLoginErrorMsg');
  const quickFillFieldSelect = document.getElementById('quickFillFieldSelect');
  const quickFillFieldBtn = document.getElementById('quickFillFieldBtn');

  // Removal Modal
  const removalModal = document.getElementById('removalModal');
  const closeRemovalModalBtn = document.getElementById('closeRemovalModalBtn');
  const cancelRemovalBtn = document.getElementById('cancelRemovalBtn');
  const removalForm = document.getElementById('removalForm');
  const removalTargetCode = document.getElementById('removalTargetCode');
  const removalVerifyEmail = document.getElementById('removalVerifyEmail');
  const removalReason = document.getElementById('removalReason');
  const removalErrorBanner = document.getElementById('removalErrorBanner');
  const removalErrorMsg = document.getElementById('removalErrorMsg');
  const confirmRemovalBtn = document.getElementById('confirmRemovalBtn');

  // Confirm Delete Modal
  const confirmDeleteModal = document.getElementById('confirmDeleteModal');
  const closeDeleteModalBtn = document.getElementById('closeDeleteModalBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  const deleteTargetCode = document.getElementById('deleteTargetCode');

  // Photo Lightbox Modal
  const photoModal = document.getElementById('photoModal');
  const closePhotoModalBtn = document.getElementById('closePhotoModalBtn');
  const modalFullPhoto = document.getElementById('modalFullPhoto');
  const modalPhotoCaption = document.getElementById('modalPhotoCaption');

  const toastBanner = document.getElementById('toastBanner');

  // --------------------------------------------------------------------------
  // UTILITIES & INITIALIZATION
  // --------------------------------------------------------------------------
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showToast(message) {
    if (toastTimeout) clearTimeout(toastTimeout);
    toastBanner.textContent = message;
    toastBanner.classList.remove('hidden');
    toastTimeout = setTimeout(() => {
      toastBanner.classList.add('hidden');
    }, 3600);
  }

  function getStatusClass(status) {
    switch (status) {
      case 'Pending':
        return 'status-pending';
      case 'In Progress':
        return 'status-progress';
      case 'Work Completed':
        return 'status-completed';
      case 'Issue Resolved':
        return 'status-resolved';
      default:
        return 'status-pending';
    }
  }

  function initClients() {
    const hasUrl = cfg.SUPABASE_URL && cfg.SUPABASE_URL !== 'YOUR_SUPABASE_URL' && cfg.SUPABASE_URL.startsWith('http');
    const hasKey = cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY';

    if (hasUrl && hasKey && window.supabase && typeof window.supabase.createClient === 'function') {
      supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      isBackendConfigured = true;
      configWarningBanner.classList.add('hidden');
    } else {
      isBackendConfigured = false;
      configWarningBanner.classList.remove('hidden');
    }

    const hasEmailKey = cfg.EMAILJS_PUBLIC_KEY && cfg.EMAILJS_PUBLIC_KEY !== 'YOUR_EMAILJS_PUBLIC_KEY';
    if (hasEmailKey && window.emailjs && typeof window.emailjs.init === 'function') {
      try {
        window.emailjs.init({ publicKey: cfg.EMAILJS_PUBLIC_KEY });
        isEmailConfigured = true;
      } catch (err) {
        console.warn('EmailJS initialization skipped:', err);
      }
    }
  }

  // --------------------------------------------------------------------------
  // EMAILJS NON-BLOCKING AUTOMATION
  // --------------------------------------------------------------------------
  async function sendOtpEmail(toEmail, citizenName, serviceType, otpCode, complaintId, description) {
    if (!isEmailConfigured || !cfg.EMAILJS_SERVICE_ID || !cfg.EMAILJS_REGISTRATION_TEMPLATE_ID) {
      throw new Error('EmailJS keys are not configured in config.js.');
    }
    if (cfg.EMAILJS_SERVICE_ID.startsWith('YOUR_') || cfg.EMAILJS_REGISTRATION_TEMPLATE_ID.startsWith('YOUR_')) {
      throw new Error('Please replace placeholder EmailJS keys in config.js.');
    }

    await window.emailjs.send(cfg.EMAILJS_SERVICE_ID, cfg.EMAILJS_REGISTRATION_TEMPLATE_ID, {
      to_email: toEmail,
      citizen_name: citizenName,
      otp_code: otpCode,
      complaint_id: complaintId,
      service_type: serviceType,
      description: description,
      portal_url: window.location.href.split('#')[0]
    });
  }

  async function sendStatusEmail(complaint, newStatus, assignedOfficer, resolutionNotes) {
    if (!isEmailConfigured || !cfg.EMAILJS_SERVICE_ID || !cfg.EMAILJS_STATUS_TEMPLATE_ID) {
      return;
    }
    if (cfg.EMAILJS_SERVICE_ID.startsWith('YOUR_') || cfg.EMAILJS_STATUS_TEMPLATE_ID.startsWith('YOUR_')) {
      return;
    }
    try {
      const statusMessage =
        resolutionNotes ||
        complaint.resolution_description ||
        `Your complaint status has been updated to ${newStatus}. Please track your complaint on the portal for full details.`;

      await window.emailjs.send(cfg.EMAILJS_SERVICE_ID, cfg.EMAILJS_STATUS_TEMPLATE_ID, {
        to_email: complaint.citizen_email,
        citizen_name: complaint.citizen_name,
        complaint_id: complaint.complaint_code,
        complaint_code: complaint.complaint_code,
        status_title: newStatus,
        status: newStatus,
        status_message: statusMessage,
        assigned_officer: assignedOfficer || complaint.assigned_personnel_name || 'Gram Panchayat Administration',
        resolution_notes: statusMessage,
        portal_url: window.location.href.split('#')[0]
      });
    } catch (err) {
      console.warn('EmailJS status notification failed (non-blocking):', err);
    }
  }

  // --------------------------------------------------------------------------
  // CLIENT-SIDE IMAGE COMPRESSION (HTML5 CANVAS)
  // --------------------------------------------------------------------------
  function compressImageToBlob(file, maxWidth = 1024, quality = 0.75) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Canvas image compression failed.'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Unable to load image for compression.'));
      };
      img.src = objectUrl;
    });
  }

  async function uploadToSupabaseBucket(bucketName, filePath, fileOrBlob, contentType) {
    const { error: uploadError } = await supabaseClient.storage
      .from(bucketName)
      .upload(filePath, fileOrBlob, {
        contentType: contentType || 'image/jpeg',
        upsert: false
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data: urlData } = supabaseClient.storage.from(bucketName).getPublicUrl(filePath);
    return urlData.publicUrl;
  }

  // --------------------------------------------------------------------------
  // SESSION & NAVIGATION
  // --------------------------------------------------------------------------
  function isAdminLoggedIn() {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'active';
  }

  function getLoggedInFieldOfficer() {
    const raw = sessionStorage.getItem(FIELD_SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return fieldPersonnel.find((p) => p.id === parsed.id) || parsed;
    } catch {
      return null;
    }
  }

  function updateHeaderControls() {
    if (isAdminLoggedIn()) {
      headerAdminBtnLabel.textContent = 'Admin Dashboard';
    } else if (getLoggedInFieldOfficer()) {
      headerAdminBtnLabel.textContent = 'Field Portal';
    } else {
      headerAdminBtnLabel.textContent = 'Staff / Admin Login';
    }
  }

  function navigateTo(viewName) {
    if (viewName === 'admin' && !isAdminLoggedIn()) {
      openLoginModal('admin');
      return;
    }
    if (viewName === 'field' && !getLoggedInFieldOfficer()) {
      openLoginModal('field');
      return;
    }

    Object.keys(views).forEach((key) => {
      if (views[key]) {
        views[key].classList.toggle('active', key === viewName);
      }
    });

    navHomeBtn.classList.toggle('hidden', viewName === 'home');
    updateHeaderControls();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewName === 'admin') {
      renderAdminDashboard();
    } else if (viewName === 'field') {
      renderFieldDashboard();
    }
  }

  // --------------------------------------------------------------------------
  // SUPABASE DATA LOADING & REALTIME SYNC
  // --------------------------------------------------------------------------
  async function loadAllData() {
    if (!isBackendConfigured) return;

    try {
      const [compRes, staffRes] = await Promise.all([
        supabaseClient.from('complaints').select('*').order('created_at', { ascending: false }),
        supabaseClient.from('field_personnel').select('*').order('department', { ascending: true }).order('staff_code', { ascending: true })
      ]);

      if (compRes.error) throw compRes.error;
      if (staffRes.error) throw staffRes.error;

      complaints = compRes.data || [];
      fieldPersonnel = staffRes.data || [];

      populateQuickFillFieldDropdown();

      if (views.admin.classList.contains('active')) {
        renderAdminDashboard();
      }
      if (views.field.classList.contains('active')) {
        renderFieldDashboard();
      }
      if (views.track.classList.contains('active') && currentTrackedComplaint) {
        const refreshed = complaints.find((c) => c.complaint_code === currentTrackedComplaint.complaint_code);
        if (refreshed) {
          renderTrackResult(refreshed);
        }
      }
    } catch (err) {
      console.error('Error loading Supabase data:', err);
      showToast('Database sync warning: ' + (err.message || 'Check Supabase setup.'));
    }
  }

  function setupRealtimeSubscription() {
    if (!isBackendConfigured || realtimeChannel) return;

    realtimeChannel = supabaseClient
      .channel('jan-voice-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'complaints' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new && isAdminLoggedIn()) {
            showToast('New complaint received: ' + payload.new.complaint_code);
          }
          loadAllData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'field_personnel' },
        () => {
          loadAllData();
        }
      )
      .subscribe();
  }

  // --------------------------------------------------------------------------
  // FEATURE 1: CITIZEN MAKE A COMPLAINT
  // --------------------------------------------------------------------------
  function generateComplaintCode() {
    const year = new Date().getFullYear();
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `JV-${year}-${randomPart}`;
  }

  function clearComplaintFormErrors() {
    ['fullName', 'contactNumber', 'citizenEmail', 'serviceType', 'problemDescription', 'photoEvidence'].forEach((id) => {
      const errEl = document.getElementById('error-' + id);
      if (errEl) errEl.textContent = '';
    });
    [fullNameInput, contactNumberInput, citizenEmailInput, serviceTypeInput, problemDescriptionInput].forEach((el) => {
      if (el) el.classList.remove('input-error');
    });
    uploadDropZone.classList.remove('input-error');
  }

  function validateComplaintForm() {
    clearComplaintFormErrors();
    let isValid = true;

    const fullName = fullNameInput.value.trim();
    if (fullName.length < 2) {
      document.getElementById('error-fullName').textContent = 'Please enter applicant full name (minimum 2 characters).';
      fullNameInput.classList.add('input-error');
      isValid = false;
    }

    const contact = contactNumberInput.value.trim();
    if (!/^\d{10}$/.test(contact)) {
      document.getElementById('error-contactNumber').textContent = 'Please enter a valid 10-digit mobile number.';
      contactNumberInput.classList.add('input-error');
      isValid = false;
    }

    const email = citizenEmailInput.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById('error-citizenEmail').textContent = 'Please enter a valid Email ID for confirmation and verification.';
      citizenEmailInput.classList.add('input-error');
      isValid = false;
    }

    if (!serviceTypeInput.value) {
      document.getElementById('error-serviceType').textContent = 'Please select a Type of Service Issue.';
      serviceTypeInput.classList.add('input-error');
      isValid = false;
    }

    const desc = problemDescriptionInput.value.trim();
    if (desc.length < 20) {
      document.getElementById('error-problemDescription').textContent = 'Please provide a detailed description (minimum 20 characters).';
      problemDescriptionInput.classList.add('input-error');
      isValid = false;
    }

    if (!selectedComplaintPhotoFile) {
      document.getElementById('error-photoEvidence').textContent = 'Please upload a relevant photo of the problem (.jpg, .jpeg, .png).';
      uploadDropZone.classList.add('input-error');
      isValid = false;
    }

    return isValid;
  }

  function handleComplaintPhotoSelection(file) {
    const errEl = document.getElementById('error-photoEvidence');
    errEl.textContent = '';
    uploadDropZone.classList.remove('input-error');

    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      errEl.textContent = 'Invalid file format. Only JPG, JPEG, and PNG images are accepted.';
      photoEvidenceInput.value = '';
      return;
    }
    if (file.size > MAX_RAW_FILE_BYTES) {
      errEl.textContent = 'Image exceeds 10 MB limit. Please select a smaller file.';
      photoEvidenceInput.value = '';
      return;
    }

    selectedComplaintPhotoFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      photoPreviewImg.src = e.target.result;
      photoFileName.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB — will compress on submit)`;
      uploadPlaceholder.classList.add('hidden');
      uploadPreviewContainer.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }

  function resetComplaintForm() {
    complaintForm.reset();
    clearComplaintFormErrors();
    clearOtpState(true);
    selectedComplaintPhotoFile = null;
    photoPreviewImg.src = '';
    photoFileName.textContent = '';
    uploadPreviewContainer.classList.add('hidden');
    uploadPlaceholder.classList.remove('hidden');
    descCharCounter.textContent = '0 / 20 min characters';
    descCharCounter.classList.remove('valid');
  }

  function showOtpError(message) {
    otpInlineErrorMsg.textContent = message;
    otpInlineError.classList.remove('hidden');
  }

  function hideOtpError() {
    otpInlineError.classList.add('hidden');
  }

  function stopOtpCooldownTimer() {
    if (otpCooldownInterval) {
      clearInterval(otpCooldownInterval);
      otpCooldownInterval = null;
    }
  }

  function clearOtpState(unlockEmail = true) {
    otpSession = null;
    stopOtpCooldownTimer();
    hideOtpError();
    if (otpCodeInput) otpCodeInput.value = '';
    if (otpVerificationCard) otpVerificationCard.classList.add('hidden');
    if (complaintSubmitActions) complaintSubmitActions.classList.remove('hidden');
    if (unlockEmail && citizenEmailInput) {
      citizenEmailInput.readOnly = false;
    }
  }

  function startOtpCooldownTimer() {
    stopOtpCooldownTimer();
    const updateBtn = () => {
      if (!otpSession) {
        stopOtpCooldownTimer();
        return;
      }
      const remainingMs = otpSession.cooldownUntil - Date.now();
      if (remainingMs <= 0) {
        resendOtpBtn.disabled = false;
        resendOtpBtn.textContent = 'Resend Code';
        stopOtpCooldownTimer();
      } else {
        const secs = Math.ceil(remainingMs / 1000);
        resendOtpBtn.disabled = true;
        resendOtpBtn.textContent = `Resend Code (${secs}s)`;
      }
    };
    updateBtn();
    otpCooldownInterval = setInterval(updateBtn, 1000);
  }

  async function dispatchOtpFlow(isResend = false) {
    const email = citizenEmailInput.value.trim().toLowerCase();
    const citizenName = fullNameInput.value.trim();
    const serviceType = serviceTypeInput.value;
    const description = problemDescriptionInput.value.trim();

    const targetBtn = isResend ? resendOtpBtn : submitComplaintBtn;
    const targetLabel = isResend ? resendOtpBtn : submitComplaintBtnLabel;
    const originalText = isResend ? 'Resend Code' : 'Verify Email & Proceed';

    targetBtn.disabled = true;
    targetLabel.textContent = 'Sending OTP...';
    hideOtpError();

    try {
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const complaintId = (isResend && otpSession && otpSession.complaintId)
        ? otpSession.complaintId
        : generateComplaintCode();

      await sendOtpEmail(email, citizenName, serviceType, otpCode, complaintId, description);

      otpSession = {
        code: otpCode,
        complaintId: complaintId,
        email: email,
        expiresAt: Date.now() + 5 * 60 * 1000, // 5-minute expiry
        attempts: 0,
        maxAttempts: 3,
        cooldownUntil: Date.now() + 60 * 1000 // 60-second resend cooldown
      };

      citizenEmailInput.readOnly = true;
      otpTargetEmailDisplay.textContent = email;
      otpCodeInput.value = '';
      complaintSubmitActions.classList.add('hidden');
      otpVerificationCard.classList.remove('hidden');
      startOtpCooldownTimer();
      showToast('6-digit verification code sent to ' + email);
      setTimeout(() => otpCodeInput.focus(), 60);
    } catch (err) {
      console.error('OTP dispatch failed:', err);
      const msg = err.message || 'Failed to send verification email. Please check EmailJS settings.';
      if (isResend) {
        showOtpError(msg);
      } else {
        showToast(msg);
      }
    } finally {
      if (!isResend) {
        targetBtn.disabled = false;
        targetLabel.textContent = originalText;
      }
    }
  }

  async function handleComplaintSubmit(e) {
    e.preventDefault();
    if (!validateComplaintForm()) {
      showToast('Please correct the highlighted form fields.');
      return;
    }
    if (!isBackendConfigured) {
      showToast('Please configure SUPABASE_URL and SUPABASE_ANON_KEY in config.js first.');
      return;
    }
    await dispatchOtpFlow(false);
  }

  async function handleVerifyOtpAndSubmit() {
    hideOtpError();

    if (!otpSession) {
      showOtpError('Verification session not found. Please request a new code.');
      return;
    }

    // 1. Email Lock Check
    const currentEmail = citizenEmailInput.value.trim().toLowerCase();
    if (currentEmail !== otpSession.email) {
      showOtpError('Email address changed after OTP dispatch. Please click Change Email and verify again.');
      return;
    }

    // 2. Expiry Check
    if (Date.now() > otpSession.expiresAt) {
      showOtpError('Verification code expired. Please request a new code.');
      return;
    }

    // 3. Brute-Force Guard
    const enteredCode = otpCodeInput.value.trim();
    if (!/^\d{6}$/.test(enteredCode)) {
      showOtpError('Please enter the 6-digit numeric verification code.');
      return;
    }

    otpSession.attempts += 1;
    if (otpSession.attempts > otpSession.maxAttempts) {
      otpSession.code = null;
      showOtpError('Maximum verification attempts exceeded. Please request a new code after cooldown.');
      return;
    }

    if (enteredCode !== otpSession.code) {
      const remaining = otpSession.maxAttempts - otpSession.attempts;
      if (remaining <= 0) {
        otpSession.code = null;
        showOtpError('Incorrect code. Maximum attempts reached — please request a new code.');
      } else {
        showOtpError(`Incorrect verification code. ${remaining} attempt(s) remaining.`);
      }
      return;
    }

    // 4. Match & Commit to Supabase (No second email sent to conserve quota)
    verifyOtpSubmitBtn.disabled = true;
    verifyOtpSubmitBtnLabel.textContent = 'Compressing & Submitting...';

    try {
      const complaintCode = otpSession.complaintId || generateComplaintCode();
      const compressedBlob = await compressImageToBlob(selectedComplaintPhotoFile, 1024, 0.75);
      const storagePath = `${complaintCode}_${Date.now()}.jpg`;
      const photoUrl = await uploadToSupabaseBucket('complaint-photos', storagePath, compressedBlob, 'image/jpeg');

      const recordPayload = {
        complaint_code: complaintCode,
        citizen_name: fullNameInput.value.trim(),
        contact_number: contactNumberInput.value.trim(),
        citizen_email: currentEmail,
        service_type: serviceTypeInput.value,
        description: problemDescriptionInput.value.trim(),
        initial_photo_url: photoUrl,
        status: 'Pending'
      };

      const { data: inserted, error: insertError } = await supabaseClient
        .from('complaints')
        .insert([recordPayload])
        .select()
        .single();

      if (insertError) throw insertError;

      lastSubmittedComplaint = inserted;

      // Populate Official Acknowledgement Receipt Card directly on UI
      generatedComplaintIdEl.textContent = inserted.complaint_code;
      ackCitizenName.textContent = inserted.citizen_name;
      ackCitizenEmail.textContent = inserted.citizen_email;
      ackServiceType.textContent = inserted.service_type;
      ackSubmittedDate.textContent = formatDateTime(inserted.created_at);

      resetComplaintForm();
      await loadAllData();
      navigateTo('confirmation');
      showToast('Email verified and complaint registered: ' + inserted.complaint_code);
    } catch (err) {
      console.error('Complaint submission failed:', err);
      showOtpError('Submission failed: ' + (err.message || 'Please check Supabase configuration.'));
    } finally {
      verifyOtpSubmitBtn.disabled = false;
      verifyOtpSubmitBtnLabel.textContent = 'Verify & Submit Complaint';
    }
  }

  // --------------------------------------------------------------------------
  // FEATURE 2: TRACK A COMPLAINT & REQUEST REMOVAL
  // --------------------------------------------------------------------------
  function updateStepper(status) {
    [stepPending, stepProgress, stepCompleted, stepResolved].forEach((s) => s.classList.remove('done', 'current'));
    [line1, line2, line3].forEach((l) => l.classList.remove('done'));

    if (status === 'Pending') {
      stepPending.classList.add('current');
    } else if (status === 'In Progress') {
      stepPending.classList.add('done');
      line1.classList.add('done');
      stepProgress.classList.add('current');
    } else if (status === 'Work Completed') {
      stepPending.classList.add('done');
      line1.classList.add('done');
      stepProgress.classList.add('done');
      line2.classList.add('done');
      stepCompleted.classList.add('current');
    } else if (status === 'Issue Resolved') {
      stepPending.classList.add('done');
      line1.classList.add('done');
      stepProgress.classList.add('done');
      line2.classList.add('done');
      stepCompleted.classList.add('done');
      line3.classList.add('done');
      stepResolved.classList.add('done');
    }
  }

  function renderTrackResult(complaint) {
    currentTrackedComplaint = complaint;
    trackErrorBanner.classList.add('hidden');
    trackResultCard.classList.remove('hidden');

    resComplaintId.textContent = complaint.complaint_code;
    resSubmittedDate.textContent = formatDateTime(complaint.created_at);
    resStatusBadge.textContent = complaint.status;
    resStatusBadge.className = 'status-badge ' + getStatusClass(complaint.status);

    resRemovalBadge.classList.toggle('hidden', !complaint.removal_requested);
    trackRemovalBanner.classList.toggle('hidden', !complaint.removal_requested);

    updateStepper(complaint.status);

    resApplicantName.textContent = complaint.citizen_name;
    resContact.textContent = complaint.contact_number;
    resCategory.textContent = complaint.service_type;
    resAssignedOfficer.textContent = complaint.assigned_personnel_name || 'Not yet assigned';
    resDescription.textContent = complaint.description;

    resPhotoThumb.src = complaint.initial_photo_url;
    resPhotoThumb.onclick = () => openPhotoModal(complaint.initial_photo_url, `${complaint.complaint_code} — Submitted Problem Photo`);
    resViewPhotoBtn.onclick = () => openPhotoModal(complaint.initial_photo_url, `${complaint.complaint_code} — Submitted Problem Photo`);

    // Resolution Proof Section
    const hasResolution =
      complaint.status === 'Work Completed' ||
      complaint.status === 'Issue Resolved' ||
      Boolean(complaint.resolution_description || complaint.resolution_photo_url);

    if (hasResolution) {
      resResolutionBlock.classList.remove('hidden');
      resResolutionDesc.textContent = complaint.resolution_description || 'Work completed by field officer.';

      if (complaint.resolution_photo_url) {
        resResolutionPhotoWrap.classList.remove('hidden');
        resResolutionPhotoThumb.src = complaint.resolution_photo_url;
        resResolutionPhotoThumb.onclick = () => openPhotoModal(complaint.resolution_photo_url, `${complaint.complaint_code} — After-Repair Proof Photo`);
        resViewResolutionPhotoBtn.onclick = () => openPhotoModal(complaint.resolution_photo_url, `${complaint.complaint_code} — After-Repair Proof Photo`);
      } else {
        resResolutionPhotoWrap.classList.add('hidden');
      }

      if (complaint.resolution_doc_url) {
        resResolutionDocWrap.classList.remove('hidden');
        resResolutionDocLink.href = complaint.resolution_doc_url;
      } else {
        resResolutionDocWrap.classList.add('hidden');
      }
    } else {
      resResolutionBlock.classList.add('hidden');
    }

    // Show "Not Me / Request Removal" only if Pending or In Progress and not yet requested
    const canRequestRemoval =
      (complaint.status === 'Pending' || complaint.status === 'In Progress') && !complaint.removal_requested;
    trackRemovalActionRow.classList.toggle('hidden', !canRequestRemoval);
  }

  async function searchComplaintByCode(rawCode) {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      trackResultCard.classList.add('hidden');
      trackErrorMessage.textContent = 'Please enter a valid Complaint ID (e.g., JV-2026-1042).';
      trackErrorBanner.classList.remove('hidden');
      return;
    }

    if (!isBackendConfigured) {
      showToast('Please configure Supabase credentials in config.js to look up live records.');
      return;
    }

    try {
      const { data, error } = await supabaseClient
        .from('complaints')
        .select('*')
        .ilike('complaint_code', code)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        currentTrackedComplaint = null;
        trackResultCard.classList.add('hidden');
        trackErrorMessage.textContent = `No complaint matching "${code}" was found. Please verify the ID and try again.`;
        trackErrorBanner.classList.remove('hidden');
        return;
      }

      renderTrackResult(data);
    } catch (err) {
      console.error('Track lookup failed:', err);
      showToast('Lookup failed: ' + (err.message || 'Database error.'));
    }
  }

  function openRemovalModal() {
    if (!currentTrackedComplaint) return;
    removalTargetCode.textContent = currentTrackedComplaint.complaint_code;
    removalVerifyEmail.value = '';
    removalReason.value = '';
    removalErrorBanner.classList.add('hidden');
    removalModal.classList.remove('hidden');
    setTimeout(() => removalVerifyEmail.focus(), 50);
  }

  function closeRemovalModal() {
    removalModal.classList.add('hidden');
  }

  async function handleRemovalSubmit(e) {
    e.preventDefault();
    if (!currentTrackedComplaint) return;

    const enteredEmail = removalVerifyEmail.value.trim().toLowerCase();
    const actualEmail = (currentTrackedComplaint.citizen_email || '').trim().toLowerCase();

    if (!enteredEmail || enteredEmail !== actualEmail) {
      removalErrorMsg.textContent = 'The entered Email ID does not match the email registered with this complaint.';
      removalErrorBanner.classList.remove('hidden');
      return;
    }

    confirmRemovalBtn.disabled = true;
    try {
      const { data, error } = await supabaseClient
        .from('complaints')
        .update({
          removal_requested: true,
          removal_reason: removalReason.value.trim() || 'Citizen requested removal via Track portal.'
        })
        .eq('id', currentTrackedComplaint.id)
        .select()
        .single();

      if (error) throw error;

      closeRemovalModal();
      renderTrackResult(data);
      await loadAllData();
      showToast('Removal request flagged for Administrator review.');
    } catch (err) {
      console.error('Removal request update failed:', err);
      removalErrorMsg.textContent = 'Unable to submit request: ' + (err.message || 'Database error.');
      removalErrorBanner.classList.remove('hidden');
    } finally {
      confirmRemovalBtn.disabled = false;
    }
  }

  // --------------------------------------------------------------------------
  // FEATURE 3: ADMIN DASHBOARD + ASSIGNMENT + REALTIME
  // --------------------------------------------------------------------------
  function renderAdminMetrics() {
    metricTotal.textContent = complaints.length;
    metricPending.textContent = complaints.filter((c) => c.status === 'Pending').length;
    metricProgress.textContent = complaints.filter((c) => c.status === 'In Progress').length;
    metricCompleted.textContent = complaints.filter((c) => c.status === 'Work Completed').length;
    metricResolved.textContent = complaints.filter((c) => c.status === 'Issue Resolved').length;
    personnelCountBadge.textContent = fieldPersonnel.length;
  }

  function renderAdminComplaintsList() {
    const query = adminSearchQuery.trim().toLowerCase();

    const filtered = complaints.filter((c) => {
      let matchesFilter = true;
      if (adminFilter === 'Removal Requested') {
        matchesFilter = Boolean(c.removal_requested);
      } else if (adminFilter !== 'All') {
        matchesFilter = c.status === adminFilter;
      }

      const matchesSearch =
        !query ||
        (c.complaint_code && c.complaint_code.toLowerCase().includes(query)) ||
        (c.citizen_name && c.citizen_name.toLowerCase().includes(query)) ||
        (c.citizen_email && c.citizen_email.toLowerCase().includes(query)) ||
        (c.service_type && c.service_type.toLowerCase().includes(query));

      return matchesFilter && matchesSearch;
    });

    if (filtered.length === 0) {
      adminComplaintsList.innerHTML = '';
      adminEmptyState.classList.remove('hidden');
      return;
    }

    adminEmptyState.classList.add('hidden');
    adminComplaintsList.innerHTML = filtered
      .map((c) => {
        const deptStaff = fieldPersonnel.filter((p) => p.department === c.service_type);
        const staffOptionsHtml = deptStaff
          .map((p) => {
            const label =
              p.availability_status === 'Available'
                ? `${p.name} (${p.staff_code}) — Available`
                : `${p.name} (${p.staff_code}) — Busy (${p.active_complaint_id || 'Assigned'})`;
            return `<option value="${escapeHtml(p.id)}" ${p.availability_status !== 'Available' ? 'data-busy="true"' : ''}>${escapeHtml(label)}</option>`;
          })
          .join('');

        const mailtoSubject = encodeURIComponent(`Regarding Gram Panchayat Complaint ${c.complaint_code}`);
        const mailtoHref = `mailto:${encodeURIComponent(c.citizen_email)}?subject=${mailtoSubject}`;

        return `
          <article class="admin-complaint-card ${c.removal_requested ? 'removal-flagged' : ''}" data-complaint-id="${escapeHtml(c.id)}">
            <div class="admin-card-header">
              <div class="admin-card-id-group">
                <span class="admin-card-code">${escapeHtml(c.complaint_code)}</span>
                <span class="admin-card-date">Submitted: ${escapeHtml(formatDateTime(c.created_at))}</span>
              </div>
              <div class="admin-card-badges">
                ${c.removal_requested ? '<span class="status-badge status-removal">Removal Requested by Citizen</span>' : ''}
                <span class="status-badge ${getStatusClass(c.status)}">${escapeHtml(c.status)}</span>
              </div>
            </div>

            ${
              c.removal_requested
                ? `<div class="admin-removal-note">
                     <strong>Citizen Removal Request:</strong> ${escapeHtml(c.removal_reason || 'No reason provided.')}
                   </div>`
                : ''
            }

            <div class="admin-card-body">
              <div class="admin-card-meta-list">
                <div><strong>Citizen:</strong> ${escapeHtml(c.citizen_name)}</div>
                <div><strong>Mobile:</strong> ${escapeHtml(c.contact_number)}</div>
                <div><strong>Email:</strong> ${escapeHtml(c.citizen_email)}</div>
                <div><strong>Service Type:</strong> ${escapeHtml(c.service_type)}</div>
                <div><strong>Assigned Officer:</strong> ${escapeHtml(c.assigned_personnel_name || 'Unassigned')}</div>
              </div>

              <div>
                <p class="admin-card-desc">${escapeHtml(c.description)}</p>
              </div>

              <div>
                <img
                  src="${escapeHtml(c.initial_photo_url)}"
                  alt="Problem photo for ${escapeHtml(c.complaint_code)}"
                  class="admin-card-thumb"
                  data-photo-url="${escapeHtml(c.initial_photo_url)}"
                  data-photo-caption="${escapeHtml(c.complaint_code + ' — Citizen Problem Photo')}"
                />
              </div>
            </div>

            ${
              c.status === 'Work Completed' || c.resolution_description || c.resolution_photo_url
                ? `<div class="admin-proof-summary">
                     <div>
                       <strong>Field Resolution Notes:</strong> ${escapeHtml(c.resolution_description || 'Submitted by field officer.')}
                       ${
                         c.resolution_doc_url
                           ? ` | <a href="${escapeHtml(c.resolution_doc_url)}" target="_blank" rel="noopener noreferrer">View Supporting Doc</a>`
                           : ''
                       }
                     </div>
                     <div class="admin-utility-actions">
                       ${
                         c.resolution_photo_url
                           ? `<button type="button" class="btn btn-sm btn-outline view-proof-btn" data-photo-url="${escapeHtml(c.resolution_photo_url)}" data-photo-caption="${escapeHtml(c.complaint_code + ' — After-Repair Proof')}">View Proof Photo</button>`
                           : ''
                       }
                       ${
                         c.status === 'Work Completed'
                           ? `<button type="button" class="btn btn-sm btn-primary approve-resolve-btn" data-id="${escapeHtml(c.id)}">Review Proof &amp; Mark Resolved</button>`
                           : ''
                       }
                     </div>
                   </div>`
                : ''
            }

            <div class="admin-card-actions">
              <div class="assign-control-row">
                ${
                  c.status === 'Pending'
                    ? `
                      <select class="assign-staff-select" aria-label="Select field officer for ${escapeHtml(c.complaint_code)}">
                        <option value="">-- Assign ${escapeHtml(c.service_type)} Officer --</option>
                        ${staffOptionsHtml}
                      </select>
                      <button type="button" class="btn btn-sm btn-primary assign-start-btn" data-id="${escapeHtml(c.id)}">Assign &amp; Start</button>
                    `
                    : ''
                }
                <select class="status-override-select" data-id="${escapeHtml(c.id)}" aria-label="Update status for ${escapeHtml(c.complaint_code)}">
                  <option value="Pending" ${c.status === 'Pending' ? 'selected' : ''}>Pending</option>
                  <option value="In Progress" ${c.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                  <option value="Work Completed" ${c.status === 'Work Completed' ? 'selected' : ''}>Work Completed</option>
                  <option value="Issue Resolved" ${c.status === 'Issue Resolved' ? 'selected' : ''}>Issue Resolved</option>
                </select>
              </div>

              <div class="admin-utility-actions">
                <a href="${mailtoHref}" class="btn btn-sm btn-secondary">Message Citizen</a>
                <button type="button" class="btn btn-sm btn-outline-danger remove-complaint-btn" data-id="${escapeHtml(c.id)}">Remove</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAdminPersonnelPanel() {
    const grouped = {};
    fieldPersonnel.forEach((p) => {
      if (!grouped[p.department]) grouped[p.department] = [];
      grouped[p.department].push(p);
    });

    const departments = Object.keys(grouped);
    if (departments.length === 0) {
      adminPersonnelGrid.innerHTML = '<div class="empty-state"><p>No field personnel found. Run supabase_setup.sql to seed officers.</p></div>';
      return;
    }

    adminPersonnelGrid.innerHTML = departments
      .map((dept) => {
        const rows = grouped[dept]
          .map((p) => {
            const isAvailable = p.availability_status === 'Available';
            const badgeClass = isAvailable ? 'status-resolved' : 'status-pending';
            const badgeText = isAvailable
              ? 'Available'
              : `Busy — Assigned to ${p.active_complaint_id || 'Task'}`;
            return `
              <div class="personnel-row">
                <div class="personnel-info">
                  <strong>${escapeHtml(p.name)}</strong>
                  <span>${escapeHtml(p.staff_code)} &middot; ${escapeHtml(p.email)}</span>
                </div>
                <span class="status-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
              </div>
            `;
          })
          .join('');

        return `
          <div class="dept-group-card">
            <div class="dept-group-title">${escapeHtml(dept)}</div>
            <div>${rows}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderAdminDashboard() {
    renderAdminMetrics();
    renderAdminComplaintsList();
    renderAdminPersonnelPanel();
  }

  async function assignPersonnelAndStart(complaintId, personnelId) {
    if (!personnelId) {
      showToast('Please select a field officer from the dropdown.');
      return;
    }

    const complaint = complaints.find((c) => c.id === complaintId);
    const officer = fieldPersonnel.find((p) => p.id === personnelId);
    if (!complaint || !officer) return;

    try {
      const { error: compErr } = await supabaseClient
        .from('complaints')
        .update({
          assigned_personnel_id: officer.id,
          assigned_personnel_name: officer.name,
          status: 'In Progress'
        })
        .eq('id', complaint.id);

      if (compErr) throw compErr;

      const { error: staffErr } = await supabaseClient
        .from('field_personnel')
        .update({
          availability_status: 'Busy',
          active_complaint_id: complaint.complaint_code
        })
        .eq('id', officer.id);

      if (staffErr) throw staffErr;

      // Automated Email #2: In Progress
      sendStatusEmail(complaint, 'In Progress', officer.name, `Your complaint has been assigned to field officer ${officer.name} (${officer.staff_code}).`);

      await loadAllData();
      showToast(`Assigned ${officer.name} to ${complaint.complaint_code} (In Progress).`);
    } catch (err) {
      console.error('Assignment failed:', err);
      showToast('Assignment failed: ' + (err.message || 'Database error.'));
    }
  }

  async function updateComplaintStatus(complaintId, newStatus) {
    const complaint = complaints.find((c) => c.id === complaintId);
    if (!complaint || complaint.status === newStatus) return;

    try {
      const { error } = await supabaseClient
        .from('complaints')
        .update({ status: newStatus })
        .eq('id', complaint.id);

      if (error) throw error;

      // Automated Status Update Email
      const defaultMessages = {
        Pending: 'Your complaint has been placed in the Pending queue for review.',
        'In Progress': 'Your complaint is now In Progress and under active field review.',
        'Work Completed': 'Field work has been completed and is awaiting final verification.',
        'Issue Resolved':
          complaint.resolution_description ||
          'Your civic grievance has been verified and marked as Issue Resolved. View proof on the Track a Complaint page.'
      };
      sendStatusEmail(
        complaint,
        newStatus,
        complaint.assigned_personnel_name,
        defaultMessages[newStatus]
      );

      await loadAllData();
      showToast(`${complaint.complaint_code} updated to ${newStatus}.`);
    } catch (err) {
      console.error('Status update failed:', err);
      showToast('Status update failed: ' + (err.message || 'Database error.'));
    }
  }

  function openConfirmDeleteModal(complaintId) {
    const complaint = complaints.find((c) => c.id === complaintId);
    if (!complaint) return;
    pendingDeleteComplaint = complaint;
    deleteTargetCode.textContent = complaint.complaint_code;
    confirmDeleteModal.classList.remove('hidden');
  }

  function closeConfirmDeleteModal() {
    pendingDeleteComplaint = null;
    confirmDeleteModal.classList.add('hidden');
  }

  async function executeDeleteComplaint() {
    if (!pendingDeleteComplaint) return;
    const target = pendingDeleteComplaint;

    confirmDeleteBtn.disabled = true;
    try {
      // Reset assigned worker back to Available if linked
      if (target.assigned_personnel_id) {
        await supabaseClient
          .from('field_personnel')
          .update({
            availability_status: 'Available',
            active_complaint_id: null
          })
          .eq('id', target.assigned_personnel_id);
      }

      const { error } = await supabaseClient
        .from('complaints')
        .delete()
        .eq('id', target.id);

      if (error) throw error;

      closeConfirmDeleteModal();
      await loadAllData();
      showToast(`Complaint ${target.complaint_code} deleted.`);
    } catch (err) {
      console.error('Delete failed:', err);
      showToast('Delete failed: ' + (err.message || 'Database error.'));
    } finally {
      confirmDeleteBtn.disabled = false;
    }
  }

  // --------------------------------------------------------------------------
  // FEATURE 4: FIELD PERSONNEL PORTAL
  // --------------------------------------------------------------------------
  function renderFieldDashboard() {
    const officer = getLoggedInFieldOfficer();
    if (!officer) return;

    fieldOfficerName.textContent = officer.name;
    fieldOfficerCode.textContent = officer.staff_code;
    fieldOfficerDept.textContent = officer.department;
    fieldOfficerCodeDetail.textContent = officer.staff_code;
    fieldOfficerEmail.textContent = officer.email;
    fieldActiveCode.textContent = officer.active_complaint_id || 'None';

    const isAvailable = officer.availability_status === 'Available';
    fieldStatusBadge.textContent = officer.availability_status;
    fieldStatusBadge.className = 'status-badge ' + (isAvailable ? 'status-resolved' : 'status-pending');

    // Find active assigned complaint
    const activeTask = complaints.find(
      (c) =>
        (officer.active_complaint_id && c.complaint_code === officer.active_complaint_id) ||
        (c.assigned_personnel_id === officer.id && c.status === 'In Progress')
    );

    if (!activeTask) {
      fieldActiveTaskContainer.innerHTML = `
        <div class="empty-state">
          <p>You currently have no active assigned complaints. Your status is <strong>Available</strong> for new assignments.</p>
        </div>
      `;
    } else {
      selectedResolutionPhotoFile = null;
      selectedResolutionDocFile = null;
      fieldActiveTaskContainer.innerHTML = `
        <div class="field-task-grid">
          <div class="field-task-details">
            <div><span class="status-badge ${getStatusClass(activeTask.status)}">${escapeHtml(activeTask.status)}</span></div>
            <h3>${escapeHtml(activeTask.complaint_code)} — ${escapeHtml(activeTask.service_type)}</h3>
            <div><strong>Citizen Name:</strong> ${escapeHtml(activeTask.citizen_name)}</div>
            <div><strong>Contact Number:</strong> ${escapeHtml(activeTask.contact_number)}</div>
            <div><strong>Submitted:</strong> ${escapeHtml(formatDateTime(activeTask.created_at))}</div>
            <div>
              <strong>Problem Description:</strong>
              <p class="detail-paragraph">${escapeHtml(activeTask.description)}</p>
            </div>
            <div>
              <strong>Original Problem Photo:</strong>
              <div class="res-photo-wrap" style="margin-top:8px;">
                <img src="${escapeHtml(activeTask.initial_photo_url)}" alt="Original problem photo" class="clickable-thumb field-orig-photo" />
              </div>
            </div>
          </div>

          <form id="fieldCompletionForm" class="field-completion-form" novalidate>
            <h3 style="margin-top:0;color:var(--primary);">Submit Completion Report</h3>
            <div class="form-group">
              <label for="resolutionDescription">Action Taken / Resolution Description <span class="req-star">*</span></label>
              <textarea id="resolutionDescription" rows="4" placeholder="Describe the inspection findings and repair work completed..." required></textarea>
            </div>
            <div class="form-group">
              <label for="resolutionPhoto">After-Repair Photo Proof (.jpg, .jpeg, .png) <span class="req-star">*</span></label>
              <input type="file" id="resolutionPhoto" accept=".jpg,.jpeg,.png,image/jpeg,image/png" required />
              <div id="resolutionPhotoPreviewWrap" class="hidden" style="margin-top:8px;">
                <img id="resolutionPhotoPreviewImg" src="" alt="After-repair preview" style="max-width:100%;max-height:140px;border-radius:6px;border:1px solid #D1D5DB;" />
              </div>
            </div>
            <div class="form-group">
              <label for="resolutionDoc">Supporting Document Proof (Optional: .pdf, .jpg, .png)</label>
              <input type="file" id="resolutionDoc" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
            </div>
            <button type="submit" id="submitCompletionBtn" class="btn btn-primary btn-block">Submit Completion Report</button>
          </form>
        </div>
      `;

      const origPhoto = fieldActiveTaskContainer.querySelector('.field-orig-photo');
      if (origPhoto) {
        origPhoto.addEventListener('click', () =>
          openPhotoModal(activeTask.initial_photo_url, `${activeTask.complaint_code} — Original Citizen Photo`)
        );
      }

      const resPhotoInput = document.getElementById('resolutionPhoto');
      const resPhotoPreviewWrap = document.getElementById('resolutionPhotoPreviewWrap');
      const resPhotoPreviewImg = document.getElementById('resolutionPhotoPreviewImg');
      const resDocInput = document.getElementById('resolutionDoc');
      const completionForm = document.getElementById('fieldCompletionForm');

      resPhotoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
          showToast('After-repair photo must be JPG or PNG.');
          resPhotoInput.value = '';
          return;
        }
        selectedResolutionPhotoFile = file;
        const reader = new FileReader();
        reader.onload = (ev) => {
          resPhotoPreviewImg.src = ev.target.result;
          resPhotoPreviewWrap.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
      });

      resDocInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) {
          selectedResolutionDocFile = null;
          return;
        }
        if (!ALLOWED_DOC_TYPES.includes(file.type)) {
          showToast('Supporting document must be PDF, JPG, or PNG.');
          resDocInput.value = '';
          selectedResolutionDocFile = null;
          return;
        }
        selectedResolutionDocFile = file;
      });

      completionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const notes = document.getElementById('resolutionDescription').value.trim();
        if (notes.length < 10) {
          showToast('Please enter a detailed resolution description (minimum 10 characters).');
          return;
        }
        if (!selectedResolutionPhotoFile) {
          showToast('Please upload an after-repair photo proof.');
          return;
        }

        const btn = document.getElementById('submitCompletionBtn');
        btn.disabled = true;
        btn.textContent = 'Uploading Proof & Saving...';

        try {
          const compressedProof = await compressImageToBlob(selectedResolutionPhotoFile, 1024, 0.75);
          const proofPath = `${activeTask.complaint_code}_proof_${Date.now()}.jpg`;
          const proofPhotoUrl = await uploadToSupabaseBucket('resolution-proofs', proofPath, compressedProof, 'image/jpeg');

          let docUrl = null;
          if (selectedResolutionDocFile) {
            const ext = selectedResolutionDocFile.name.split('.').pop() || 'pdf';
            const docPath = `${activeTask.complaint_code}_doc_${Date.now()}.${ext}`;
            docUrl = await uploadToSupabaseBucket('resolution-proofs', docPath, selectedResolutionDocFile, selectedResolutionDocFile.type);
          }

          const { error: compErr } = await supabaseClient
            .from('complaints')
            .update({
              resolution_description: notes,
              resolution_photo_url: proofPhotoUrl,
              resolution_doc_url: docUrl,
              status: 'Work Completed'
            })
            .eq('id', activeTask.id);

          if (compErr) throw compErr;

          const { error: staffErr } = await supabaseClient
            .from('field_personnel')
            .update({
              availability_status: 'Available',
              active_complaint_id: null
            })
            .eq('id', officer.id);

          if (staffErr) throw staffErr;

          await loadAllData();
          showToast(`Completion report submitted for ${activeTask.complaint_code}. Status set to Available.`);
        } catch (err) {
          console.error('Completion report failed:', err);
          showToast('Submission failed: ' + (err.message || 'Database error.'));
          btn.disabled = false;
          btn.textContent = 'Submit Completion Report';
        }
      });
    }

    // Past Completed Tasks
    const pastTasks = complaints.filter(
      (c) =>
        c.assigned_personnel_id === officer.id &&
        (c.status === 'Work Completed' || c.status === 'Issue Resolved')
    );

    if (pastTasks.length === 0) {
      fieldCompletedTasksList.innerHTML = '<div class="empty-state"><p>No completed tasks recorded yet.</p></div>';
    } else {
      fieldCompletedTasksList.innerHTML = pastTasks
        .map(
          (t) => `
          <div class="field-history-item">
            <div>
              <strong>${escapeHtml(t.complaint_code)}</strong> &middot; ${escapeHtml(t.service_type)}
              <div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">${escapeHtml(t.resolution_description || '')}</div>
            </div>
            <span class="status-badge ${getStatusClass(t.status)}">${escapeHtml(t.status)}</span>
          </div>
        `
        )
        .join('');
    }
  }

  // --------------------------------------------------------------------------
  // STAFF / ADMIN LOGIN & PHOTO LIGHTBOX MODALS
  // --------------------------------------------------------------------------
  function switchLoginTab(role) {
    const isAdmin = role === 'admin';
    loginTabAdmin.classList.toggle('active', isAdmin);
    loginTabField.classList.toggle('active', !isAdmin);
    adminLoginForm.classList.toggle('hidden', !isAdmin);
    fieldLoginForm.classList.toggle('hidden', isAdmin);
    loginErrorBanner.classList.add('hidden');
    fieldLoginErrorBanner.classList.add('hidden');
  }

  function openLoginModal(defaultRole = 'admin') {
    adminLoginForm.reset();
    fieldLoginForm.reset();
    switchLoginTab(defaultRole);
    staffLoginModal.classList.remove('hidden');
  }

  function closeLoginModal() {
    staffLoginModal.classList.add('hidden');
  }

  function populateQuickFillFieldDropdown() {
    quickFillFieldSelect.innerHTML =
      '<option value="">-- Select a Field Officer --</option>' +
      fieldPersonnel
        .map(
          (p) =>
            `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.department)} — ${escapeHtml(p.staff_code)})</option>`
        )
        .join('');
  }

  function openPhotoModal(src, caption) {
    modalFullPhoto.src = src;
    modalPhotoCaption.textContent = caption || '';
    photoModal.classList.remove('hidden');
  }

  function closePhotoModal() {
    photoModal.classList.add('hidden');
    modalFullPhoto.src = '';
  }

  // --------------------------------------------------------------------------
  // EVENT LISTENERS
  // --------------------------------------------------------------------------
  brandHomeBtn.addEventListener('click', () => navigateTo('home'));
  navHomeBtn.addEventListener('click', () => navigateTo('home'));
  goToComplaintBtn.addEventListener('click', () => navigateTo('complaint'));
  goToTrackBtn.addEventListener('click', () => navigateTo('track'));

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-nav')));
  });

  headerAdminBtn.addEventListener('click', () => {
    if (isAdminLoggedIn()) {
      navigateTo('admin');
    } else if (getLoggedInFieldOfficer()) {
      navigateTo('field');
    } else {
      openLoginModal('admin');
    }
  });

  // Complaint Form Events
  contactNumberInput.addEventListener('input', () => {
    contactNumberInput.value = contactNumberInput.value.replace(/\D/g, '').slice(0, 10);
  });

  problemDescriptionInput.addEventListener('input', () => {
    const len = problemDescriptionInput.value.trim().length;
    descCharCounter.textContent = `${len} / 20 min characters`;
    descCharCounter.classList.toggle('valid', len >= 20);
  });

  uploadDropZone.addEventListener('click', (e) => {
    if (e.target === removePhotoBtn || removePhotoBtn.contains(e.target)) return;
    photoEvidenceInput.click();
  });

  photoEvidenceInput.addEventListener('change', (e) => {
    handleComplaintPhotoSelection(e.target.files[0]);
  });

  removePhotoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectedComplaintPhotoFile = null;
    photoEvidenceInput.value = '';
    photoPreviewImg.src = '';
    uploadPreviewContainer.classList.add('hidden');
    uploadPlaceholder.classList.remove('hidden');
  });

  complaintForm.addEventListener('submit', handleComplaintSubmit);

  // Inline OTP Verification Events
  otpCodeInput.addEventListener('input', () => {
    otpCodeInput.value = otpCodeInput.value.replace(/\D/g, '').slice(0, 6);
  });

  verifyOtpSubmitBtn.addEventListener('click', handleVerifyOtpAndSubmit);

  resendOtpBtn.addEventListener('click', () => {
    if (!otpSession || Date.now() < otpSession.cooldownUntil) return;
    dispatchOtpFlow(true);
  });

  changeEmailBtn.addEventListener('click', () => {
    clearOtpState(true);
    citizenEmailInput.focus();
  });

  // Confirmation Actions
  copyIdBtn.addEventListener('click', async () => {
    if (!lastSubmittedComplaint) return;
    try {
      await navigator.clipboard.writeText(lastSubmittedComplaint.complaint_code);
      copyIdBtnText.textContent = 'Copied';
      setTimeout(() => {
        copyIdBtnText.textContent = 'Copy ID';
      }, 2000);
    } catch {
      showToast('Copy Complaint ID: ' + lastSubmittedComplaint.complaint_code);
    }
  });

  printAckBtn.addEventListener('click', () => window.print());

  trackGeneratedBtn.addEventListener('click', () => {
    if (!lastSubmittedComplaint) return;
    navigateTo('track');
    trackIdInput.value = lastSubmittedComplaint.complaint_code;
    searchComplaintByCode(lastSubmittedComplaint.complaint_code);
  });

  // Track Form Events
  trackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    searchComplaintByCode(trackIdInput.value);
  });

  document.querySelectorAll('.sample-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const sampleId = chip.getAttribute('data-sample-id');
      trackIdInput.value = sampleId;
      searchComplaintByCode(sampleId);
    });
  });

  requestRemovalBtn.addEventListener('click', openRemovalModal);
  closeRemovalModalBtn.addEventListener('click', closeRemovalModal);
  cancelRemovalBtn.addEventListener('click', closeRemovalModal);
  removalForm.addEventListener('submit', handleRemovalSubmit);

  // Admin Panel Tabs & Filters
  [adminPanelTabComplaints, adminPanelTabPersonnel].forEach((tab) => {
    tab.addEventListener('click', () => {
      activeAdminPanel = tab.getAttribute('data-admin-panel');
      adminPanelTabComplaints.classList.toggle('active', activeAdminPanel === 'complaints');
      adminPanelTabPersonnel.classList.toggle('active', activeAdminPanel === 'personnel');
      adminPanelComplaints.classList.toggle('hidden', activeAdminPanel !== 'complaints');
      adminPanelPersonnel.classList.toggle('hidden', activeAdminPanel !== 'personnel');
    });
  });

  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      adminFilter = tab.getAttribute('data-filter');
      renderAdminComplaintsList();
    });
  });

  adminSearchInput.addEventListener('input', () => {
    adminSearchQuery = adminSearchInput.value;
    renderAdminComplaintsList();
  });

  // Delegated Admin Card Actions
  adminComplaintsList.addEventListener('click', (e) => {
    const thumb = e.target.closest('.admin-card-thumb, .view-proof-btn');
    if (thumb) {
      openPhotoModal(thumb.getAttribute('data-photo-url'), thumb.getAttribute('data-photo-caption'));
      return;
    }

    const assignBtn = e.target.closest('.assign-start-btn');
    if (assignBtn) {
      const card = assignBtn.closest('.admin-complaint-card');
      const select = card.querySelector('.assign-staff-select');
      assignPersonnelAndStart(assignBtn.getAttribute('data-id'), select ? select.value : '');
      return;
    }

    const approveBtn = e.target.closest('.approve-resolve-btn');
    if (approveBtn) {
      updateComplaintStatus(approveBtn.getAttribute('data-id'), 'Issue Resolved');
      return;
    }

    const removeBtn = e.target.closest('.remove-complaint-btn');
    if (removeBtn) {
      openConfirmDeleteModal(removeBtn.getAttribute('data-id'));
    }
  });

  adminComplaintsList.addEventListener('change', (e) => {
    if (e.target.classList.contains('status-override-select')) {
      updateComplaintStatus(e.target.getAttribute('data-id'), e.target.value);
    }
  });

  // Delete Modal
  closeDeleteModalBtn.addEventListener('click', closeConfirmDeleteModal);
  cancelDeleteBtn.addEventListener('click', closeConfirmDeleteModal);
  confirmDeleteBtn.addEventListener('click', executeDeleteComplaint);

  // Login Modal Events
  loginTabAdmin.addEventListener('click', () => switchLoginTab('admin'));
  loginTabField.addEventListener('click', () => switchLoginTab('field'));
  closeLoginModalBtn.addEventListener('click', closeLoginModal);
  document.querySelectorAll('.cancel-login-btn').forEach((b) => b.addEventListener('click', closeLoginModal));

  quickFillAdminBtn.addEventListener('click', () => {
    adminUsernameInput.value = cfg.ADMIN_USERNAME || 'admin';
    adminPasswordInput.value = cfg.ADMIN_PASSWORD || 'admin123';
  });

  quickFillFieldBtn.addEventListener('click', () => {
    const selectedId = quickFillFieldSelect.value;
    const officer = fieldPersonnel.find((p) => p.id === selectedId);
    if (!officer) {
      showToast('Please select a Field Officer from the dropdown first.');
      return;
    }
    fieldLoginIdentifier.value = officer.email;
    fieldLoginPassword.value = officer.demo_password;
  });

  adminLoginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = adminUsernameInput.value.trim();
    const p = adminPasswordInput.value;
    if (u === (cfg.ADMIN_USERNAME || 'admin') && p === (cfg.ADMIN_PASSWORD || 'admin123')) {
      sessionStorage.removeItem(FIELD_SESSION_KEY);
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'active');
      closeLoginModal();
      navigateTo('admin');
      showToast('Signed in as Gram Panchayat Administrator.');
    } else {
      loginErrorBanner.classList.remove('hidden');
    }
  });

  fieldLoginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const identifier = fieldLoginIdentifier.value.trim().toLowerCase();
    const pwd = fieldLoginPassword.value;

    const matched = fieldPersonnel.find(
      (p) =>
        (p.email.toLowerCase() === identifier || p.staff_code.toLowerCase() === identifier) &&
        p.demo_password === pwd
    );

    if (matched) {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      sessionStorage.setItem(FIELD_SESSION_KEY, JSON.stringify({ id: matched.id, staff_code: matched.staff_code }));
      closeLoginModal();
      navigateTo('field');
      showToast(`Signed in as ${matched.name} (${matched.staff_code}).`);
    } else {
      fieldLoginErrorMsg.textContent = isBackendConfigured
        ? 'Invalid staff email/code or password.'
        : 'Please configure Supabase in config.js and run supabase_setup.sql first.';
      fieldLoginErrorBanner.classList.remove('hidden');
    }
  });

  adminLogoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    updateHeaderControls();
    navigateTo('home');
    showToast('Logged out of Admin Dashboard.');
  });

  fieldLogoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(FIELD_SESSION_KEY);
    updateHeaderControls();
    navigateTo('home');
    showToast('Logged out of Field Personnel Portal.');
  });

  // Photo Lightbox
  closePhotoModalBtn.addEventListener('click', closePhotoModal);
  photoModal.addEventListener('click', (e) => {
    if (e.target === photoModal) closePhotoModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLoginModal();
      closeRemovalModal();
      closeConfirmDeleteModal();
      closePhotoModal();
    }
  });

  // --------------------------------------------------------------------------
  // BOOTSTRAP
  // --------------------------------------------------------------------------
  initClients();
  updateHeaderControls();
  loadAllData();
  setupRealtimeSubscription();
})();
