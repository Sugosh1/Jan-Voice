/**
 * Gram Panchayat Grievance Redressal Portal
 * Client-side state management, validation, localStorage persistence, and views.
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'gp_portal_complaints_v1';
  const SESSION_KEY = 'gp_portal_admin_session_v1';
  const ADMIN_CREDENTIALS = { username: 'admin', password: 'admin123' };
  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];
  const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

  /**
   * Generate clean SVG data URIs as realistic placeholder photo evidence for sample records.
   */
  function createSamplePhotoDataUri(title, subtitle, accentColor) {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
        <rect width="640" height="400" fill="#E5E7EB" />
        <rect x="24" y="24" width="592" height="352" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2" />
        <rect x="24" y="24" width="592" height="52" rx="8" fill="#0F2C59" />
        <text x="44" y="56" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">OFFICIAL EVIDENCE RECORD</text>
        <circle cx="320" cy="180" r="46" fill="${accentColor}" fill-opacity="0.15" stroke="${accentColor}" stroke-width="3" />
        <path d="M302 180h36M320 162v36" stroke="${accentColor}" stroke-width="4" stroke-linecap="round" />
        <text x="320" y="265" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#0F2C59">${escapeXml(title)}</text>
        <text x="320" y="296" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" fill="#4B5563">${escapeXml(subtitle)}</text>
        <text x="320" y="346" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#6B7280">Gram Panchayat Digital Archive | Sample Evidence Image</text>
      </svg>
    `.trim();
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  const SAMPLE_COMPLAINTS = [
    {
      id: 'GP-2026-1042',
      fullName: 'Rameshwar Prasad Verma',
      contactNumber: '9876543210',
      wardArea: 'Ward 2 - Main Bazaar Road',
      problemCategory: 'Water Supply',
      problemDescription:
        'Main drinking water pipeline near the primary school junction has developed a leakage, causing low water pressure across 18 households and waterlogging on the lane.',
      photoDataUrl: createSamplePhotoDataUri(
        'Water Pipeline Leakage',
        'Ward 2 - Main Bazaar Road Junction',
        '#D97706'
      ),
      status: 'Pending',
      submittedAt: '2026-12-05T10:15:00.000Z'
    },
    {
      id: 'GP-2026-1038',
      fullName: 'Sunita Devi Sharma',
      contactNumber: '9823415670',
      wardArea: 'Ward 5 - Panchayat Bhavan Vicinity',
      problemCategory: 'Street Lights',
      problemDescription:
        'Four consecutive LED street light poles along the Panchayat Bhavan approach road have been non-functional for the past six days, creating safety concerns after dusk.',
      photoDataUrl: createSamplePhotoDataUri(
        'Non-Functional Street Lights',
        'Ward 5 - Panchayat Bhavan Approach Road',
        '#2563EB'
      ),
      status: 'In Progress',
      submittedAt: '2026-12-03T14:40:00.000Z'
    },
    {
      id: 'GP-2026-1025',
      fullName: 'Mahesh Kumar Patel',
      contactNumber: '9755123489',
      wardArea: 'Ward 6 - South Canal Area',
      problemCategory: 'Roads & Drainage',
      problemDescription:
        'Stormwater drainage culvert near South Canal crossing was blocked with silt and debris, leading to overflow onto the village connecting road.',
      photoDataUrl: createSamplePhotoDataUri(
        'Drainage Culvert Cleared',
        'Ward 6 - South Canal Crossing',
        '#15803D'
      ),
      status: 'Issue Resolved',
      submittedAt: '2026-11-28T09:20:00.000Z'
    }
  ];

  // Application State
  let complaints = [];
  let adminFilter = 'All';
  let adminSearchQuery = '';
  let uploadedPhotoDataUrl = '';
  let lastSubmittedId = '';
  let toastTimeout = null;

  // DOM References
  const views = {
    home: document.getElementById('view-home'),
    complaint: document.getElementById('view-complaint'),
    confirmation: document.getElementById('view-confirmation'),
    track: document.getElementById('view-track'),
    admin: document.getElementById('view-admin')
  };

  const brandHomeBtn = document.getElementById('brandHomeBtn');
  const navHomeBtn = document.getElementById('navHomeBtn');
  const headerAdminBtn = document.getElementById('headerAdminBtn');
  const headerAdminBtnLabel = document.getElementById('headerAdminBtnLabel');
  const goToComplaintBtn = document.getElementById('goToComplaintBtn');
  const goToTrackBtn = document.getElementById('goToTrackBtn');

  // Complaint Form Elements
  const complaintForm = document.getElementById('complaintForm');
  const fullNameInput = document.getElementById('fullName');
  const contactInput = document.getElementById('contactNumber');
  const wardSelect = document.getElementById('wardArea');
  const categorySelect = document.getElementById('problemCategory');
  const descriptionInput = document.getElementById('problemDescription');
  const descCharCounter = document.getElementById('descCharCounter');
  const photoInput = document.getElementById('photoEvidence');
  const uploadDropZone = document.getElementById('uploadDropZone');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const uploadPreviewContainer = document.getElementById('uploadPreviewContainer');
  const photoPreviewImg = document.getElementById('photoPreviewImg');
  const photoFileName = document.getElementById('photoFileName');
  const removePhotoBtn = document.getElementById('removePhotoBtn');

  // Confirmation Elements
  const generatedComplaintIdEl = document.getElementById('generatedComplaintId');
  const copyIdBtn = document.getElementById('copyIdBtn');
  const copyIdBtnText = document.getElementById('copyIdBtnText');
  const trackGeneratedBtn = document.getElementById('trackGeneratedBtn');

  // Track Elements
  const trackForm = document.getElementById('trackForm');
  const trackIdInput = document.getElementById('trackIdInput');
  const trackErrorBanner = document.getElementById('trackErrorBanner');
  const trackErrorMessage = document.getElementById('trackErrorMessage');
  const trackResultCard = document.getElementById('trackResultCard');
  const resComplaintId = document.getElementById('resComplaintId');
  const resSubmittedDate = document.getElementById('resSubmittedDate');
  const resStatusBadge = document.getElementById('resStatusBadge');
  const resApplicantName = document.getElementById('resApplicantName');
  const resContact = document.getElementById('resContact');
  const resWard = document.getElementById('resWard');
  const resCategory = document.getElementById('resCategory');
  const resDescription = document.getElementById('resDescription');
  const resPhotoThumb = document.getElementById('resPhotoThumb');
  const resViewPhotoBtn = document.getElementById('resViewPhotoBtn');

  // Admin Elements
  const adminSessionUser = document.getElementById('adminSessionUser');
  const adminLogoutBtn = document.getElementById('adminLogoutBtn');
  const metricTotal = document.getElementById('metricTotal');
  const metricPending = document.getElementById('metricPending');
  const metricProgress = document.getElementById('metricProgress');
  const metricResolved = document.getElementById('metricResolved');
  const adminSearchInput = document.getElementById('adminSearchInput');
  const adminComplaintsBody = document.getElementById('adminComplaintsBody');
  const adminEmptyState = document.getElementById('adminEmptyState');

  // Modals
  const adminLoginModal = document.getElementById('adminLoginModal');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminUsernameInput = document.getElementById('adminUsername');
  const adminPasswordInput = document.getElementById('adminPassword');
  const loginErrorBanner = document.getElementById('loginErrorBanner');
  const closeLoginModalBtn = document.getElementById('closeLoginModalBtn');
  const cancelLoginBtn = document.getElementById('cancelLoginBtn');

  const photoModal = document.getElementById('photoModal');
  const closePhotoModalBtn = document.getElementById('closePhotoModalBtn');
  const modalFullPhoto = document.getElementById('modalFullPhoto');
  const modalPhotoCaption = document.getElementById('modalPhotoCaption');
  const toastBanner = document.getElementById('toastBanner');

  // ==================== STORAGE HELPERS ====================

  function loadComplaints() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        complaints = SAMPLE_COMPLAINTS.slice();
        saveComplaints();
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        complaints = parsed;
      } else {
        complaints = SAMPLE_COMPLAINTS.slice();
        saveComplaints();
      }
    } catch (err) {
      complaints = SAMPLE_COMPLAINTS.slice();
    }
  }

  function saveComplaints() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(complaints));
    } catch (err) {
      showToast('Storage quota reached. Consider removing older records.');
    }
  }

  function isAdminLoggedIn() {
    return localStorage.getItem(SESSION_KEY) === 'active';
  }

  function setAdminSession(active) {
    if (active) {
      localStorage.setItem(SESSION_KEY, 'active');
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
    updateHeaderAuthUI();
  }

  function updateHeaderAuthUI() {
    if (isAdminLoggedIn()) {
      headerAdminBtnLabel.textContent = 'Admin Dashboard';
    } else {
      headerAdminBtnLabel.textContent = 'Admin Login';
    }
  }

  // ==================== NAVIGATION ====================

  function showView(viewName) {
    if (viewName === 'admin' && !isAdminLoggedIn()) {
      openLoginModal();
      return;
    }

    Object.keys(views).forEach((key) => {
      views[key].classList.toggle('active', key === viewName);
    });

    navHomeBtn.classList.toggle('hidden', viewName === 'home');

    if (viewName === 'admin') {
      renderAdminDashboard();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==================== TOAST & FORMATTERS ====================

  function showToast(message) {
    toastBanner.textContent = message;
    toastBanner.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastBanner.classList.add('hidden');
    }, 3200);
  }

  function formatDate(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getStatusClass(status) {
    if (status === 'In Progress') return 'status-progress';
    if (status === 'Issue Resolved') return 'status-resolved';
    return 'status-pending';
  }

  function generateComplaintId() {
    const year = new Date().getFullYear();
    let candidate = '';
    do {
      const rand = Math.floor(1000 + Math.random() * 9000);
      candidate = `GP-${year}-${rand}`;
    } while (complaints.some((c) => c.id === candidate));
    return candidate;
  }

  // ==================== COMPLAINT FORM & VALIDATION ====================

  function setFieldError(fieldId, message) {
    const errorEl = document.getElementById(`error-${fieldId}`);
    const inputEl = fieldId === 'photoEvidence' ? uploadDropZone : document.getElementById(fieldId);
    if (errorEl) errorEl.textContent = message || '';
    if (inputEl) {
      inputEl.classList.toggle('invalid', Boolean(message));
    }
  }

  function clearAllFormErrors() {
    ['fullName', 'contactNumber', 'wardArea', 'problemCategory', 'problemDescription', 'photoEvidence'].forEach(
      (id) => setFieldError(id, '')
    );
  }

  function resetComplaintForm() {
    complaintForm.reset();
    clearAllFormErrors();
    uploadedPhotoDataUrl = '';
    photoPreviewImg.src = '';
    photoFileName.textContent = '';
    uploadPreviewContainer.classList.add('hidden');
    uploadPlaceholder.classList.remove('hidden');
    updateDescriptionCounter();
  }

  function updateDescriptionCounter() {
    const len = descriptionInput.value.trim().length;
    descCharCounter.textContent = `${len} / 20 min characters`;
    descCharCounter.classList.toggle('valid', len >= 20);
  }

  /**
   * Compress/resize uploaded raster image to keep localStorage reliable while preserving clarity.
   */
  function processImageFile(file) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFieldError('photoEvidence', 'Invalid file format. Please upload a JPG, JPEG, or PNG image.');
      photoInput.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFieldError('photoEvidence', 'File size exceeds 5 MB. Please choose a smaller image.');
      photoInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const maxDim = 1000;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        uploadedPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.82);

        photoPreviewImg.src = uploadedPhotoDataUrl;
        photoFileName.textContent = file.name;
        uploadPlaceholder.classList.add('hidden');
        uploadPreviewContainer.classList.remove('hidden');
        setFieldError('photoEvidence', '');
      };
      img.onerror = function () {
        setFieldError('photoEvidence', 'Could not read the selected image file.');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function validateComplaintForm() {
    clearAllFormErrors();
    let isValid = true;

    const fullName = fullNameInput.value.trim();
    if (fullName.length < 2) {
      setFieldError('fullName', 'Please enter a valid full name (at least 2 characters).');
      isValid = false;
    }

    const contact = contactInput.value.trim();
    if (!/^\d{10}$/.test(contact)) {
      setFieldError('contactNumber', 'Please enter a valid 10-digit mobile number.');
      isValid = false;
    }

    if (!wardSelect.value) {
      setFieldError('wardArea', 'Please select your Ward or Village Area.');
      isValid = false;
    }

    if (!categorySelect.value) {
      setFieldError('problemCategory', 'Please select a Problem Category.');
      isValid = false;
    }

    const desc = descriptionInput.value.trim();
    if (desc.length < 20) {
      setFieldError('problemDescription', 'Please provide a detailed description (minimum 20 characters).');
      isValid = false;
    }

    if (!uploadedPhotoDataUrl) {
      setFieldError('photoEvidence', 'Photo evidence (.jpg, .jpeg, .png) is mandatory.');
      isValid = false;
    }

    return isValid;
  }

  function handleComplaintSubmit(e) {
    e.preventDefault();
    if (!validateComplaintForm()) {
      showToast('Please complete all mandatory fields accurately.');
      return;
    }

    const newComplaint = {
      id: generateComplaintId(),
      fullName: fullNameInput.value.trim(),
      contactNumber: contactInput.value.trim(),
      wardArea: wardSelect.value,
      problemCategory: categorySelect.value,
      problemDescription: descriptionInput.value.trim(),
      photoDataUrl: uploadedPhotoDataUrl,
      status: 'Pending',
      submittedAt: new Date().toISOString()
    };

    complaints.unshift(newComplaint);
    saveComplaints();

    lastSubmittedId = newComplaint.id;
    generatedComplaintIdEl.textContent = newComplaint.id;
    copyIdBtnText.textContent = 'Copy ID';

    resetComplaintForm();
    showView('confirmation');
  }

  // ==================== TRACK COMPLAINT ====================

  function renderTrackedComplaint(complaint) {
    trackErrorBanner.classList.add('hidden');
    trackResultCard.classList.remove('hidden');

    resComplaintId.textContent = complaint.id;
    resSubmittedDate.textContent = formatDate(complaint.submittedAt);
    resStatusBadge.textContent = complaint.status;
    resStatusBadge.className = `status-badge ${getStatusClass(complaint.status)}`;

    resApplicantName.textContent = complaint.fullName;
    resContact.textContent = complaint.contactNumber;
    resWard.textContent = complaint.wardArea;
    resCategory.textContent = complaint.problemCategory;
    resDescription.textContent = complaint.problemDescription;
    resPhotoThumb.src = complaint.photoDataUrl;

    const openPhoto = () => openPhotoModal(complaint.photoDataUrl, `${complaint.id} - ${complaint.problemCategory}`);
    resPhotoThumb.onclick = openPhoto;
    resViewPhotoBtn.onclick = openPhoto;

    updateStepper(complaint.status);
  }

  function updateStepper(status) {
    const stepPending = document.getElementById('step-pending');
    const stepProgress = document.getElementById('step-progress');
    const stepResolved = document.getElementById('step-resolved');
    const line1 = document.getElementById('line-1');
    const line2 = document.getElementById('line-2');

    stepPending.className = 'stepper-step';
    stepProgress.className = 'stepper-step';
    stepResolved.className = 'stepper-step';
    line1.className = 'stepper-line';
    line2.className = 'stepper-line';

    if (status === 'Pending') {
      stepPending.classList.add('active-pending');
    } else if (status === 'In Progress') {
      stepPending.classList.add('completed');
      line1.classList.add('filled-progress');
      stepProgress.classList.add('active-progress');
    } else if (status === 'Issue Resolved') {
      stepPending.classList.add('completed');
      line1.classList.add('filled');
      stepProgress.classList.add('completed');
      line2.classList.add('filled');
      stepResolved.classList.add('active-resolved');
    }
  }

  function lookupComplaintById(rawId) {
    const query = rawId.trim().toUpperCase();
    trackIdInput.value = query;

    if (!query) {
      trackResultCard.classList.add('hidden');
      trackErrorBanner.classList.remove('hidden');
      trackErrorMessage.textContent = 'Please enter a valid Complaint ID to search.';
      return;
    }

    loadComplaints();
    const match = complaints.find((c) => c.id.toUpperCase() === query);
    if (!match) {
      trackResultCard.classList.add('hidden');
      trackErrorBanner.classList.remove('hidden');
      trackErrorMessage.textContent = `No complaint record was found for "${query}". Please check the ID and try again.`;
      return;
    }

    renderTrackedComplaint(match);
  }

  // ==================== ADMIN LOGIN & DASHBOARD ====================

  function openLoginModal() {
    loginErrorBanner.classList.add('hidden');
    adminLoginForm.reset();
    adminLoginModal.classList.remove('hidden');
    setTimeout(() => adminUsernameInput.focus(), 50);
  }

  function closeLoginModal() {
    adminLoginModal.classList.add('hidden');
  }

  function handleAdminLogin(e) {
    e.preventDefault();
    const username = adminUsernameInput.value.trim();
    const password = adminPasswordInput.value;

    if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
      setAdminSession(true);
      closeLoginModal();
      showToast('Signed in to Gram Panchayat Admin Dashboard.');
      showView('admin');
    } else {
      loginErrorBanner.classList.remove('hidden');
    }
  }

  function handleAdminLogout() {
    setAdminSession(false);
    showToast('Signed out from Admin Dashboard.');
    showView('home');
  }

  function renderAdminDashboard() {
    loadComplaints();
    adminSessionUser.textContent = ADMIN_CREDENTIALS.username;

    const total = complaints.length;
    const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
    const progressCount = complaints.filter((c) => c.status === 'In Progress').length;
    const resolvedCount = complaints.filter((c) => c.status === 'Issue Resolved').length;

    metricTotal.textContent = total;
    metricPending.textContent = pendingCount;
    metricProgress.textContent = progressCount;
    metricResolved.textContent = resolvedCount;

    const query = adminSearchQuery.trim().toLowerCase();
    const filtered = complaints.filter((c) => {
      const matchesStatus = adminFilter === 'All' || c.status === adminFilter;
      const matchesSearch =
        !query ||
        c.id.toLowerCase().includes(query) ||
        c.fullName.toLowerCase().includes(query) ||
        c.problemCategory.toLowerCase().includes(query) ||
        c.wardArea.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });

    adminComplaintsBody.innerHTML = '';

    if (filtered.length === 0) {
      adminEmptyState.classList.remove('hidden');
      return;
    }

    adminEmptyState.classList.add('hidden');

    filtered.forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <span class="table-id">${escapeHtml(c.id)}</span>
          <span class="table-subtext">${escapeHtml(formatDate(c.submittedAt))}</span>
        </td>
        <td>
          <strong>${escapeHtml(c.fullName)}</strong>
          <span class="table-subtext">Mob: ${escapeHtml(c.contactNumber)}</span>
          <span class="table-subtext">${escapeHtml(c.wardArea)}</span>
        </td>
        <td>
          <strong>${escapeHtml(c.problemCategory)}</strong>
          <p class="table-desc">${escapeHtml(c.problemDescription)}</p>
        </td>
        <td>
          <button type="button" class="table-thumb-btn" data-photo-id="${escapeHtml(c.id)}" title="View full-size photo">
            <img src="${c.photoDataUrl}" alt="Evidence for ${escapeHtml(c.id)}" />
            <span>View Full</span>
          </button>
        </td>
        <td>
          <span class="status-badge ${getStatusClass(c.status)}">${escapeHtml(c.status)}</span>
        </td>
        <td>
          <select class="status-select" data-status-id="${escapeHtml(c.id)}" aria-label="Update status for ${escapeHtml(c.id)}">
            <option value="Pending" ${c.status === 'Pending' ? 'selected' : ''}>Pending</option>
            <option value="In Progress" ${c.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option value="Issue Resolved" ${c.status === 'Issue Resolved' ? 'selected' : ''}>Issue Resolved</option>
          </select>
        </td>
      `;
      adminComplaintsBody.appendChild(tr);
    });
  }

  function updateComplaintStatus(complaintId, newStatus) {
    const target = complaints.find((c) => c.id === complaintId);
    if (!target) return;

    target.status = newStatus;
    saveComplaints();
    renderAdminDashboard();
    showToast(`Complaint ${complaintId} updated to "${newStatus}".`);
  }

  // ==================== PHOTO MODAL ====================

  function openPhotoModal(src, caption) {
    modalFullPhoto.src = src;
    modalPhotoCaption.textContent = caption || '';
    photoModal.classList.remove('hidden');
  }

  function closePhotoModal() {
    photoModal.classList.add('hidden');
    modalFullPhoto.src = '';
  }

  // ==================== EVENT LISTENERS ====================

  function bindEvents() {
    brandHomeBtn.addEventListener('click', () => showView('home'));
    navHomeBtn.addEventListener('click', () => showView('home'));

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => showView(btn.getAttribute('data-nav')));
    });

    goToComplaintBtn.addEventListener('click', () => showView('complaint'));
    goToTrackBtn.addEventListener('click', () => showView('track'));

    headerAdminBtn.addEventListener('click', () => {
      if (isAdminLoggedIn()) {
        showView('admin');
      } else {
        openLoginModal();
      }
    });

    // Form inputs
    contactInput.addEventListener('input', () => {
      contactInput.value = contactInput.value.replace(/\D/g, '').slice(0, 10);
      if (contactInput.value.length === 10) setFieldError('contactNumber', '');
    });

    descriptionInput.addEventListener('input', () => {
      updateDescriptionCounter();
      if (descriptionInput.value.trim().length >= 20) setFieldError('problemDescription', '');
    });

    photoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) processImageFile(file);
    });

    removePhotoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      photoInput.value = '';
      uploadedPhotoDataUrl = '';
      photoPreviewImg.src = '';
      photoFileName.textContent = '';
      uploadPreviewContainer.classList.add('hidden');
      uploadPlaceholder.classList.remove('hidden');
    });

    complaintForm.addEventListener('submit', handleComplaintSubmit);

    // Confirmation actions
    copyIdBtn.addEventListener('click', () => {
      if (!lastSubmittedId) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastSubmittedId).then(() => {
          copyIdBtnText.textContent = 'Copied';
          showToast(`Copied ${lastSubmittedId} to clipboard.`);
        });
      } else {
        showToast(`Complaint ID: ${lastSubmittedId}`);
      }
    });

    trackGeneratedBtn.addEventListener('click', () => {
      showView('track');
      if (lastSubmittedId) {
        lookupComplaintById(lastSubmittedId);
      }
    });

    // Track form
    trackForm.addEventListener('submit', (e) => {
      e.preventDefault();
      lookupComplaintById(trackIdInput.value);
    });

    document.querySelectorAll('[data-sample-id]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const id = chip.getAttribute('data-sample-id');
        lookupComplaintById(id);
      });
    });

    // Admin login & logout
    adminLoginForm.addEventListener('submit', handleAdminLogin);
    closeLoginModalBtn.addEventListener('click', closeLoginModal);
    cancelLoginBtn.addEventListener('click', closeLoginModal);
    adminLogoutBtn.addEventListener('click', handleAdminLogout);

    adminLoginModal.addEventListener('click', (e) => {
      if (e.target === adminLoginModal) closeLoginModal();
    });

    // Admin filters & search
    document.querySelectorAll('.filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        adminFilter = tab.getAttribute('data-filter');
        renderAdminDashboard();
      });
    });

    adminSearchInput.addEventListener('input', () => {
      adminSearchQuery = adminSearchInput.value;
      renderAdminDashboard();
    });

    // Admin table delegation (photo modal + status update)
    adminComplaintsBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-photo-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-photo-id');
      const record = complaints.find((c) => c.id === id);
      if (record) {
        openPhotoModal(record.photoDataUrl, `${record.id} - ${record.problemCategory}`);
      }
    });

    adminComplaintsBody.addEventListener('change', (e) => {
      const select = e.target.closest('[data-status-id]');
      if (!select) return;
      const id = select.getAttribute('data-status-id');
      updateComplaintStatus(id, select.value);
    });

    // Photo modal close
    closePhotoModalBtn.addEventListener('click', closePhotoModal);
    photoModal.addEventListener('click', (e) => {
      if (e.target === photoModal) closePhotoModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLoginModal();
        closePhotoModal();
      }
    });

    // Real-time sync across tabs
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) {
        loadComplaints();
        if (views.admin.classList.contains('active')) {
          renderAdminDashboard();
        }
        if (views.track.classList.contains('active') && !trackResultCard.classList.contains('hidden')) {
          lookupComplaintById(resComplaintId.textContent);
        }
      }
      if (e.key === SESSION_KEY) {
        updateHeaderAuthUI();
      }
    });
  }

  // Initialize App
  function init() {
    loadComplaints();
    updateHeaderAuthUI();
    updateDescriptionCounter();
    bindEvents();
  }

  init();
})();
