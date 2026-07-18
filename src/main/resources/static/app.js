// ----------------------------------------------------
// GLOBAL STATE & API ENDPOINTS
// ----------------------------------------------------
const API_BASE = '/api';
const ENDPOINTS = {
    sessions: `${API_BASE}/sessions`,
    attendees: `${API_BASE}/attendees`,
    checkin: `${API_BASE}/attendees/checkin`,
    stats: `${API_BASE}/attendees/stats`,
    dashboard: `${API_BASE}/analytics/dashboard`,
    feedback: `${API_BASE}/analytics/feedback`,
    polls: `${API_BASE}/analytics/polls`,
    vote: `${API_BASE}/analytics/polls/vote`
};

let sessionsData = [];
let attendeesData = [];
let feedbackData = [];
let pollData = {};
let dashboardStats = {};

// Chart References for Re-initialization
let chartAttendanceRef = null;
let chartTicketsRef = null;
let chartPollsRef = null;

// Track selected star rating for feedback entry form
let selectedRating = 5;

// ----------------------------------------------------
// CORE DOM LOAD & ATTACH EVENTS
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

// App Initialization
async function initApp() {
    await fetchAllData();
    // Default Tab
    switchTab('dashboard');
    showToast('Platform synced with H2 database', 'success');
}

// Fetch all database entities from endpoints
async function fetchAllData() {
    try {
        const [sessRes, attRes, feedRes, pollRes, dbRes] = await Promise.all([
            fetch(ENDPOINTS.sessions).then(r => r.json()),
            fetch(ENDPOINTS.attendees).then(r => r.json()),
            fetch(ENDPOINTS.feedback).then(r => r.json()),
            fetch(ENDPOINTS.polls).then(r => r.json()),
            fetch(ENDPOINTS.dashboard).then(r => r.json())
        ]);

        sessionsData = sessRes;
        attendeesData = attRes;
        feedbackData = feedRes;
        pollData = pollRes;
        dashboardStats = dbRes;

        // Render sections
        renderDashboardStats();
        renderSessions();
        renderAttendees();
        renderEngagementTab();
        populateSessionDropdowns();
        populateScannerOptions();

    } catch (error) {
        console.error('Error loading database contents:', error);
        showToast('Error syncing data from server', 'error');
    }
}

// ----------------------------------------------------
// UI TABS & NAVIGATION STATE
// ----------------------------------------------------
function setupEventListeners() {
    // Menu Tab Switching
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = item.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    // Control Panel Action buttons
    document.getElementById('btn-quick-scan').onclick = () => openModal('modal-scanner');
    document.getElementById('btn-quick-register').onclick = () => openModal('modal-attendee');
    document.getElementById('op-btn-add-session').onclick = () => openModal('modal-session');
    document.getElementById('op-btn-add-review').onclick = () => {
        switchTab('engagement');
        setTimeout(() => {
            const selectEl = document.getElementById('feedback-session-select');
            if (selectEl) selectEl.focus();
            const formEl = document.getElementById('feedback-form');
            if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    };
    document.getElementById('op-btn-poll-vote').onclick = () => switchTab('engagement');
    document.getElementById('op-btn-refresh').onclick = async () => {
        await fetchAllData();
        showToast('Database Synchronized', 'success');
    };

    // Copy public feedback URL button listener
    document.getElementById('btn-copy-feedback-url').onclick = () => {
        const publicUrl = window.location.origin + '/feedback.html';
        navigator.clipboard.writeText(publicUrl).then(() => {
            showToast('Public feedback link copied to clipboard!', 'success');
        }).catch(() => {
            showToast('Failed to copy link. URL: ' + publicUrl, 'error');
        });
    };

    // Copy public poll URL button listener
    document.getElementById('btn-copy-poll-url').onclick = () => {
        const publicUrl = window.location.origin + '/poll.html';
        navigator.clipboard.writeText(publicUrl).then(() => {
            showToast('Public poll link copied to clipboard!', 'success');
        }).catch(() => {
            showToast('Failed to copy link. URL: ' + publicUrl, 'error');
        });
    };

    // Poll Manager form submission
    document.getElementById('poll-manager-form').onsubmit = async (e) => {
        e.preventDefault();
        const questionVal = document.getElementById('new-poll-question').value.trim();
        const optionsRaw = document.getElementById('new-poll-options').value;
        const optionsList = optionsRaw.split(',').map(o => o.trim()).filter(o => o.length > 0);

        if (optionsList.length < 2) {
            showToast('Please provide at least 2 options separated by commas.', 'error');
            return;
        }

        try {
            const response = await fetch('/api/analytics/polls', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question: questionVal,
                    options: optionsList
                })
            });

            if (response.ok) {
                showToast('New live poll launched!', 'success');
                document.getElementById('poll-manager-form').reset();
                await fetchAllData();
            } else {
                showToast('Failed to update live poll', 'error');
            }
        } catch (err) {
            showToast('Network error during poll launch', 'error');
        }
    };

    // Sub-buttons inside views
    document.getElementById('btn-add-session').onclick = () => openModal('modal-session');

    // Setup Modal Closers
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.onclick = () => closeModal(btn.getAttribute('data-close'));
    });

    // Forms Submission Handlers
    document.getElementById('session-form').onsubmit = handleAddSession;
    document.getElementById('attendee-form').onsubmit = handleAddAttendee;
    document.getElementById('feedback-form').onsubmit = handleFeedbackSubmit;
    document.getElementById('btn-scanner-submit').onclick = handleScannerCheckin;

    // Search and Filter Events
    document.getElementById('session-search').oninput = renderSessions;
    document.getElementById('attendee-search').oninput = renderAttendees;
    document.getElementById('filter-ticket-type').onchange = renderAttendees;
    document.getElementById('filter-checkin-status').onchange = renderAttendees;

    // Feedback rating stars interaction
    document.querySelectorAll('.star-btn').forEach(btn => {
        btn.onclick = () => {
            selectedRating = parseInt(btn.getAttribute('data-star'));
            updateStarsUI();
        };
    });

    // Ticket View: load into Scanner emulator button
    document.getElementById('btn-qr-autoselect-scan').onclick = () => {
        const token = document.getElementById('qr-show-token').innerText;
        closeModal('modal-qrcode-show');
        openModal('modal-scanner');
        document.getElementById('scanner-input-token').value = token;
        // Select matching option in dropdown if exists
        const select = document.getElementById('scanner-select-ticket');
        select.value = "";
        for (let opt of select.options) {
            if (opt.value === token) {
                select.value = token;
                break;
            }
        }
    };
}

function switchTab(tabId) {
    // Toggle menu highlights
    document.querySelectorAll('.menu-item').forEach(item => {
        if (item.getAttribute('data-tab') === tabId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Toggle panels
    document.querySelectorAll('.tab-panel').forEach(panel => {
        if (panel.id === `tab-${tabId}`) {
            panel.classList.add('active');
        } else {
            panel.classList.remove('active');
        }
    });

    // Page updates according to tags
    const title = document.getElementById('page-title');
    const subtitle = document.getElementById('page-subtitle');

    if (tabId === 'dashboard') {
        title.innerText = 'Event Operations Dashboard';
        subtitle.innerText = 'Real-time speaker timings, attendee check-ins, and metrics.';
        renderCharts(); // Re-render to animate charts
    } else if (tabId === 'schedule') {
        title.innerText = 'TEDx Speaker Schedule';
        subtitle.innerText = 'View timeline schedule details, update status, and manage speakers.';
    } else if (tabId === 'checkin') {
        title.innerText = 'Attendee Check-In Terminal';
        subtitle.innerText = 'Register new attendees, generate ticket QR codes, and monitor check-ins.';
    } else if (tabId === 'engagement') {
        title.innerText = 'Audience Live Engagement';
        subtitle.innerText = 'Real-time topic polls and direct session reviews feed.';
        renderPollChart();
    }
}

// ----------------------------------------------------
// MODAL STATE MANAGEMENT
// ----------------------------------------------------
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
    
    // Clean up scanner fields on close
    if (modalId === 'modal-scanner') {
        document.getElementById('scanner-input-token').value = '';
        document.getElementById('scanner-select-ticket').value = '';
        document.getElementById('scanner-readout').innerText = 'Align QR ticket index...';
    }
}

// ----------------------------------------------------
// RENDERING FUNCTIONS
// ----------------------------------------------------

// 1. Dashboard Tab Overview Stats
function renderDashboardStats() {
    const totalReg = dashboardStats.totalAttendeesCount || 0;
    const maxSlots = 100;
    const remainingSpots = Math.max(0, maxSlots - totalReg);

    document.getElementById('kpi-total-registrations').innerText = totalReg;
    document.getElementById('kpi-slots-indicator').innerHTML = `<i class="fa-solid fa-ticket"></i> ${totalReg} / ${maxSlots} slots filled (${remainingSpots} on-spot remaining)`;

    document.getElementById('kpi-checked-in').innerText = dashboardStats.checkedInCount || 0;
    document.getElementById('kpi-checkin-percent').innerText = `${dashboardStats.attendanceRate || 0}% Check-in Rate`;
    document.getElementById('kpi-satisfaction').innerText = `${dashboardStats.averageFeedbackRating || 0.0} / 5.0`;
    document.getElementById('kpi-feedback-count').innerText = `${dashboardStats.feedbackCount || 0} reviews`;
    document.getElementById('kpi-active-sessions').innerText = `${dashboardStats.ongoingSessions || 0} / ${dashboardStats.totalSessions || 0}`;
    document.getElementById('kpi-completed-sessions').innerText = `${dashboardStats.completedSessions || 0} sessions completed`;

    // Ongoing session details display
    const ongoingSession = sessionsData.find(s => 'Ongoing'.equalsIgnoreCase(s.status));
    if (ongoingSession) {
        document.getElementById('current-talk-title').innerText = ongoingSession.title;
        document.getElementById('current-talk-speaker').innerText = ongoingSession.speakerName;
        document.getElementById('current-talk-meta').innerText = `${ongoingSession.speakerTitle} at ${ongoingSession.speakerCompany}`;
        document.getElementById('current-talk-room').innerText = ongoingSession.room;
        document.getElementById('current-talk-time').innerText = `${ongoingSession.startTime} - ${ongoingSession.endTime}`;
    } else {
        const nextScheduled = sessionsData.find(s => 'Scheduled'.equalsIgnoreCase(s.status));
        if (nextScheduled) {
            document.getElementById('current-talk-title').innerText = nextScheduled.title;
            document.getElementById('current-talk-speaker').innerText = `NEXT: ${nextScheduled.speakerName}`;
            document.getElementById('current-talk-meta').innerText = `${nextScheduled.speakerTitle} at ${nextScheduled.speakerCompany}`;
            document.getElementById('current-talk-room').innerText = nextScheduled.room;
            document.getElementById('current-talk-time').innerText = `${nextScheduled.startTime} - ${nextScheduled.endTime}`;
        } else {
            document.getElementById('current-talk-title').innerText = "No upcoming sessions on timeline";
            document.getElementById('current-talk-speaker').innerText = "Timeline Clear";
            document.getElementById('current-talk-meta').innerText = "All sessions are marked completed.";
            document.getElementById('current-talk-room').innerText = "N/A";
            document.getElementById('current-talk-time').innerText = "--";
        }
    }
}

// 2. Speaker Schedule Tab
function renderSessions() {
    const container = document.getElementById('timeline-container');
    container.innerHTML = '';

    const query = document.getElementById('session-search').value.toLowerCase();
    
    // Filter sessions
    const filtered = sessionsData.filter(s => {
        return s.title.toLowerCase().includes(query) || 
               s.speakerName.toLowerCase().includes(query) || 
               s.track.toLowerCase().includes(query) || 
               s.speakerCompany.toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="kpi-card" style="justify-content: center; width: 100%; padding: 40px; text-align: center;">
                <p style="color: var(--text-muted);">No sessions match your filter criteria or search phrase.</p>
            </div>
        `;
        return;
    }

    filtered.forEach(session => {
        let statusBadgeClass = 'badge-scheduled';
        if ('Ongoing'.equalsIgnoreCase(session.status)) statusBadgeClass = 'badge-ongoing';
        else if ('Completed'.equalsIgnoreCase(session.status)) statusBadgeClass = 'badge-completed';

        const item = document.createElement('div');
        item.className = 'timeline-item';
        
        // Highlight active session visually
        if ('Ongoing'.equalsIgnoreCase(session.status)) {
            item.style.borderColor = 'var(--status-ongoing)';
            item.style.background = 'linear-gradient(135deg, rgba(0, 230, 118, 0.04) 0%, rgba(26, 26, 46, 0.6) 100%)';
        }

        item.innerHTML = `
            <div class="timeline-time-col">
                <strong>${session.startTime}</strong>
                <span>to ${session.endTime}</span>
            </div>
            
            <div class="timeline-info-col">
                <h4>${session.title}</h4>
                <div class="timeline-speaker-desc">
                    By <strong>${session.speakerName}</strong> (${session.speakerTitle}, ${session.speakerCompany})
                </div>
                <div class="timeline-desc-body">${session.description}</div>
            </div>

            <div class="timeline-meta-col">
                <span class="badge-status ${statusBadgeClass}">${session.status}</span>
                <div class="timeline-meta-tags">
                    <span><i class="fa-solid fa-location-dot"></i> ${session.room}</span>
                    <span><i class="fa-solid fa-tag"></i> ${session.track}</span>
                </div>
                
                <div class="session-controls" style="margin-top: 8px;">
                    ${!'Ongoing'.equalsIgnoreCase(session.status) && !'Completed'.equalsIgnoreCase(session.status) ? `
                        <button class="btn-ctrl btn-ctrl-run" onclick="updateSessionStatus(${session.id}, 'Ongoing')" title="Start Session">
                            <i class="fa-solid fa-play"></i>
                        </button>
                    ` : ''}
                    ${'Ongoing'.equalsIgnoreCase(session.status) ? `
                        <button class="btn-ctrl btn-ctrl-check" onclick="updateSessionStatus(${session.id}, 'Completed')" title="Complete Session">
                            <i class="fa-solid fa-check"></i>
                        </button>
                    ` : ''}
                    <button class="btn-ctrl btn-ctrl-delete" onclick="deleteSession(${session.id})" title="Delete Session">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </div>
        `;
        container.appendChild(item);
    });
}

// Helper case insensitive comparator
String.prototype.equalsIgnoreCase = function (compareString) {
    return this.toLowerCase() === (compareString || '').toLowerCase();
};

// 3. Attendee Check in Tab
function renderAttendees() {
    const listBody = document.getElementById('attendees-list');
    listBody.innerHTML = '';

    const query = document.getElementById('attendee-search').value.toLowerCase();
    const typeFilter = document.getElementById('filter-ticket-type').value;
    const statusFilter = document.getElementById('filter-checkin-status').value;

    const filtered = attendeesData.filter(att => {
        const matchesQuery = att.fullName.toLowerCase().includes(query) || 
                             att.email.toLowerCase().includes(query) || 
                             att.qrToken.toLowerCase().includes(query);
        
        const matchesType = typeFilter === 'all' || att.ticketType.equalsIgnoreCase(typeFilter);
        
        let matchesStatus = true;
        if (statusFilter === 'checkedin') matchesStatus = att.checkedIn;
        else if (statusFilter === 'pending') matchesStatus = !att.checkedIn;

        return matchesQuery && matchesType && matchesStatus;
    });

    if (filtered.length === 0) {
        listBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">
                    No attendees registered or matches filters filters.
                </td>
            </tr>
        `;
        return;
    }

    filtered.forEach(att => {
        let passClass = 'pass-general';
        if (att.ticketType.equalsIgnoreCase('VIP')) passClass = 'pass-vip';
        else if (att.ticketType.equalsIgnoreCase('Student')) passClass = 'pass-student';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${att.fullName}</strong></td>
            <td>${att.email}</td>
            <td><span class="badge-pass ${passClass}">${att.ticketType} Pass</span></td>
            <td><span style="font-family: monospace; font-size: 0.8rem; color: var(--cyan);">${att.qrToken}</span></td>
            <td>
                ${att.checkedIn ? `
                    <div class="status-tag checked"><i class="fa-solid fa-circle-check"></i> Checked-In</div>
                ` : `
                    <div class="status-tag pending"><i class="fa-solid fa-circle-notch fa-spin"></i> Pending</div>
                `}
            </td>
            <td>${att.checkedInTime ? att.checkedInTime : '<span style="color: var(--text-muted);">-</span>'}</td>
            <td>
                <div class="session-controls">
                    <button class="btn-ctrl" onclick="showTicketQRCode(${att.id})" title="Show QR Ticket">
                        <i class="fa-solid fa-qrcode"></i>
                    </button>
                    ${!att.checkedIn ? `
                        <button class="btn-ctrl btn-ctrl-run" onclick="forceCheckin('${att.qrToken}')" title="Scan & Check-in">
                            <i class="fa-solid fa-user-check"></i>
                        </button>
                    ` : ''}
                    <button class="btn-ctrl btn-ctrl-delete" onclick="deleteAttendee(${att.id})" title="Delete Attendee">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </td>
        `;
        listBody.appendChild(row);
    });
}

// 4. Live Engagement Tab (Poll results and Review Stream feedback loader)
function renderEngagementTab() {
    const questionEl = document.getElementById('live-poll-question');
    if (questionEl && pollData.question) {
        questionEl.innerText = pollData.question;
    }

    const parentContainer = document.getElementById('poll-options-container');
    parentContainer.innerHTML = '';

    // Calculate total votes
    let totalVotes = 0;
    const votes = pollData.votes || {};
    Object.values(votes).forEach(v => totalVotes += v);

    // Render Poll options
    Object.keys(votes).forEach(trackKey => {
        const count = votes[trackKey];
        const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

        const optionDiv = document.createElement('div');
        optionDiv.className = 'poll-option-item';
        optionDiv.onclick = () => submitVote(trackKey);

        optionDiv.innerHTML = `
            <div class="poll-option-info">
                <strong>${trackKey}</strong>
                <span>${percent}% (${count} votes)</span>
            </div>
            <div class="poll-bar-container">
                <div class="poll-bar-fill" style="width: ${percent}%;"></div>
            </div>
        `;
        parentContainer.appendChild(optionDiv);
    });

    // Render feed reviews
    const feedbacksScroller = document.getElementById('feedbacks-container');
    feedbacksScroller.innerHTML = '';

    if (feedbackData.length === 0) {
        feedbacksScroller.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); margin: 30px 0;">
                No comments submitted yet. Submit comments using the form below!
            </div>
        `;
    } else {
        // Sort reverse order by id
        const sorted = [...feedbackData].sort((a,b) => b.id - a.id);
        sorted.forEach(fb => {
            // Render star symbols
            let starsHTML = '';
            for (let i = 1; i <= 5; i++) {
                if (i <= fb.rating) {
                    starsHTML += '<i class="fa-solid fa-star"></i>';
                } else {
                    starsHTML += '<i class="fa-regular fa-star"></i>';
                }
            }

            const item = document.createElement('div');
            item.className = 'feedback-bubble';
            item.innerHTML = `
                <div class="feedback-bubble-header">
                    <strong>${fb.sessionTitle || `Session #${fb.sessionId}`}</strong>
                    <span>${fb.timestamp || 'Just now'}</span>
                </div>
                <div class="feedback-bubble-rating">${starsHTML}</div>
                <div class="feedback-bubble-comment">${escapeHtml(fb.comment)}</div>
            `;
            feedbacksScroller.appendChild(item);
        });
    }
}

// Help dropdown populators
function populateSessionDropdowns() {
    const sessSelect = document.getElementById('feedback-session-select');
    sessSelect.innerHTML = '<option value="" disabled selected>Choose a talk session...</option>';
    
    sessionsData.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.innerText = `${s.speakerName}: "${s.title}"`;
        sessSelect.appendChild(opt);
    });
}

function populateScannerOptions() {
    const list = document.getElementById('scanner-select-ticket');
    list.innerHTML = '<option value="" disabled selected>Select from registered attendees...</option>';
    
    // Sort so pending attendees are at the top (makes scanning demonstration easier)
    const sorted = [...attendeesData].sort((a, b) => (a.checkedIn - b.checkedIn));

    sorted.forEach(att => {
        const opt = document.createElement('option');
        opt.value = att.qrToken;
        opt.innerText = `${att.fullName} (${att.ticketType} Pass) - ${att.checkedIn ? 'CHECKED IN' : 'PENDING'}`;
        list.appendChild(opt);
    });

    // Populate token when dropdown switches
    list.onchange = () => {
        document.getElementById('scanner-input-token').value = list.value;
    };
}

// ----------------------------------------------------
// DYNAMIC QR CODE DISPLAY
// ----------------------------------------------------
function showTicketQRCode(attendeeId) {
    const att = attendeesData.find(a => a.id === attendeeId);
    if (!att) return;

    document.getElementById('qr-show-name').innerText = att.fullName;
    document.getElementById('qr-show-email').innerText = att.email;
    
    const badge = document.getElementById('qr-show-badge');
    badge.innerText = `${att.ticketType} Pass`;
    badge.className = 'badge';
    if (att.ticketType.equalsIgnoreCase('VIP')) badge.classList.add('pass-vip');
    else if (att.ticketType.equalsIgnoreCase('Student')) badge.classList.add('pass-student');
    else badge.classList.add('pass-general');

    document.getElementById('qr-show-token').innerText = att.qrToken;

    // Draw QRCode in placeholder div
    const qrDiv = document.getElementById('qrcode');
    qrDiv.innerHTML = ''; // Clear prior QR codes
    
    new QRCode(qrDiv, {
        text: att.qrToken,
        width: 140,
        height: 140,
        colorDark : '#0d0d17',
        colorLight : '#ffffff',
        correctLevel : QRCode.CorrectLevel.H
    });

    openModal('modal-qrcode-show');
}

// ----------------------------------------------------
// FORM COMMUNICATIONS WITH REST API endpoints
// ----------------------------------------------------

// 1. ADD SESSIONS (POST)
async function handleAddSession(e) {
    e.preventDefault();
    
    const sessionObj = {
        title: document.getElementById('sess-title').value,
        track: document.getElementById('sess-track').value,
        speakerName: document.getElementById('sess-speaker').value,
        speakerCompany: document.getElementById('sess-company').value,
        speakerTitle: document.getElementById('sess-speaker-title').value,
        startTime: document.getElementById('sess-start').value,
        endTime: document.getElementById('sess-end').value,
        room: document.getElementById('sess-room').value,
        description: document.getElementById('sess-desc').value,
        status: 'Scheduled'
    };

    try {
        const response = await fetch(ENDPOINTS.sessions, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sessionObj)
        });

        if (response.ok) {
            closeModal('modal-session');
            document.getElementById('session-form').reset();
            showToast('New speaker session scheduled successfully!', 'success');
            await fetchAllData();
        } else {
            showToast('Failed to add session details', 'error');
        }
    } catch(err) {
        showToast('Network error while scheduling session', 'error');
    }
}

// 2. UPDATE SESSION STATES (PUT)
async function updateSessionStatus(sessionId, newStatus) {
    const orig = sessionsData.find(s => s.id === sessionId);
    if (!orig) return;

    const updated = { ...orig, status: newStatus };

    try {
        const response = await fetch(`${ENDPOINTS.sessions}/${sessionId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated)
        });

        if (response.ok) {
            showToast(`Session marked as ${newStatus}`, 'success');
            await fetchAllData();
        } else {
            showToast('Status update failed', 'error');
        }
    } catch(err) {
        showToast('Network error during status update', 'error');
    }
}

// 3. DELETE SESSIONS (DELETE)
async function deleteSession(sessionId) {
    if (!confirm('Are you sure you want to delete this session?')) return;

    try {
        const response = await fetch(`${ENDPOINTS.sessions}/${sessionId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('Session deleted', 'success');
            await fetchAllData();
        } else {
            showToast('Failed to remove event session', 'error');
        }
    } catch (e) {
        showToast('Network error while deleting session', 'error');
    }
}

// DELETE ATTENDEES (DELETE)
async function deleteAttendee(attendeeId) {
    if (!confirm('Are you sure you want to delete this attendee?')) return;

    try {
        const response = await fetch(`${ENDPOINTS.attendees}/${attendeeId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('Attendee deleted successfully', 'success');
            await fetchAllData();
        } else {
            showToast('Failed to remove attendee', 'error');
        }
    } catch (e) {
        showToast('Network error while deleting attendee', 'error');
    }
}

// 4. ADD ATTENDEE (POST)
async function handleAddAttendee(e) {
    e.preventDefault();

    const attObj = {
        fullName: document.getElementById('att-name').value,
        email: document.getElementById('att-email').value,
        ticketType: document.getElementById('att-ticket').value
    };

    try {
        const response = await fetch(ENDPOINTS.attendees, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(attObj)
        });

        if (response.ok) {
            const saved = await response.json();
            closeModal('modal-attendee');
            document.getElementById('attendee-form').reset();
            showToast(`Registered ${saved.fullName}! Ticket Token: ${saved.qrToken}`, 'success');
            await fetchAllData();
        } else {
            showToast('Error registering attendee', 'error');
        }
    } catch(err) {
        showToast('Network error on attendee registration', 'error');
    }
}

// 5. SCANNER OR QUICK TICKETS SCANNER SUBMISSION (POST)
async function handleScannerCheckin() {
    const token = document.getElementById('scanner-input-token').value.trim();
    if (!token) {
        showToast('Please enter or select a ticket QR token', 'error');
        return;
    }

    const scanReadout = document.getElementById('scanner-readout');
    scanReadout.innerText = 'Verifying Ticket...';

    try {
        const response = await fetch(`${ENDPOINTS.checkin}/${token}`, {
            method: 'POST'
        });

        const resData = await response.json();
        
        if (response.status === 200 && resData.status === 'success') {
            scanReadout.innerText = 'PASS: Checked In ✅';
            showToast(`Welcome ${resData.attendee.fullName}! Check-in recorded.`, 'success');
            
            // Wait 1s so the emulator readout is readable before closing
            setTimeout(async () => {
                closeModal('modal-scanner');
                await fetchAllData();
            }, 1000);
        } else {
            scanReadout.innerText = 'FAIL: ACCESS DENIED ❌';
            showToast(resData.message || 'Verification failed', 'error');
        }
    } catch(err) {
        scanReadout.innerText = 'FAIL: SERVER ERROR';
        showToast('Check-in communication failed', 'error');
    }
}

// Direct button checkin on tables list
async function forceCheckin(token) {
    try {
        const response = await fetch(`${ENDPOINTS.checkin}/${token}`, {
            method: 'POST'
        });
        const resData = await response.json();
        if (response.status === 200) {
            showToast(`Checked in ${resData.attendee.fullName}!`, 'success');
            await fetchAllData();
        } else {
            showToast(resData.message || 'Check-in failed', 'error');
        }
    } catch(err) {
        showToast('Communication error', 'error');
    }
}

// 6. FEEDBACK SUBMISSIONS (POST)
async function handleFeedbackSubmit(e) {
    e.preventDefault();

    const sessionId = document.getElementById('feedback-session-select').value;
    const commentVal = document.getElementById('feedback-comment').value;

    if (!sessionId) {
        showToast('Please select a talk session first', 'error');
        return;
    }

    const payload = {
        sessionId: parseInt(sessionId),
        rating: selectedRating,
        comment: commentVal
    };

    try {
        const response = await fetch(ENDPOINTS.feedback, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            document.getElementById('feedback-comment').value = '';
            showToast('Thank you! Feedback review submitted.', 'success');
            selectedRating = 5;
            updateStarsUI();
            await fetchAllData();
        } else {
            showToast('Failed to post review feedback', 'error');
        }
    } catch (e) {
        showToast('Network error during feedback submit', 'error');
    }
}

// 7. POLL OPTION VOTE (POST)
async function submitVote(optionName) {
    try {
        const response = await fetch(`${ENDPOINTS.vote}?option=${encodeURIComponent(optionName)}`, {
            method: 'POST'
        });

        if (response.ok) {
            showToast(`Vote counted for "${optionName}"`, 'success');
            await fetchAllData();
        } else {
            showToast('Unable to cast vote', 'error');
        }
    } catch (e) {
        showToast('Network error during poll voting', 'error');
    }
}

// ----------------------------------------------------
// HELPER VISUALS
// ----------------------------------------------------

function updateStarsUI() {
    document.querySelectorAll('.star-btn').forEach(btn => {
        const val = parseInt(btn.getAttribute('data-star'));
        const icon = btn.querySelector('i');
        if (val <= selectedRating) {
            icon.className = 'fa-solid fa-star';
            btn.classList.add('active');
        } else {
            icon.className = 'fa-regular fa-star';
            btn.classList.remove('active');
        }
    });
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    
    // Set border prefix colors based on warning logs
    if (type === 'error') {
        toast.style.borderLeftColor = '#ff2d55';
    } else {
        toast.style.borderLeftColor = 'var(--purple)';
    }

    toast.className = 'toast-visible';

    // Clear after 3 seconds
    setTimeout(() => {
        toast.className = 'toast-hidden';
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

// ----------------------------------------------------
// CHARTJS VISUALIZATIONS GENERATORS
// ----------------------------------------------------
function renderCharts() {
    // Check if ChartJS is available
    if (typeof Chart === 'undefined') return;

    // 1. Attendance Funnel Chart (Doughnut)
    const attendCanvas = document.getElementById('chart-attendance');
    if (attendCanvas) {
        if (chartAttendanceRef) {
            chartAttendanceRef.destroy();
        }

        const checkedInCount = dashboardStats.checkedInCount || 0;
        const total = dashboardStats.totalAttendeesCount || 0;
        const remaining = total - checkedInCount;

        chartAttendanceRef = new Chart(attendCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Checked-In', 'Pending Check-In'],
                datasets: [{
                    data: [checkedInCount, remaining],
                    backgroundColor: ['#00e676', '#141423'],
                    borderColor: ['var(--status-ongoing)', 'var(--border-color)'],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#9fa0b6',
                            font: { family: 'Outfit', size: 11 }
                        }
                    }
                },
                cutout: '70%'
            }
        });
    }

    // 2. Ticket Types Distribution (Bar)
    const ticketCanvas = document.getElementById('chart-tickets');
    if (ticketCanvas) {
        if (chartTicketsRef) {
            chartTicketsRef.destroy();
        }

        const details = attendeesData;
        const vip = details.filter(a => a.ticketType.equalsIgnoreCase('VIP')).length;
        const gen = details.filter(a => a.ticketType.equalsIgnoreCase('General')).length;
        const stud = details.filter(a => a.ticketType.equalsIgnoreCase('Student')).length;

        chartTicketsRef = new Chart(ticketCanvas, {
            type: 'bar',
            data: {
                labels: ['VIP Passes', 'General Passes', 'Student Passes'],
                datasets: [{
                    label: 'Sold',
                    data: [vip, gen, stud],
                    backgroundColor: ['#ffd700', '#c0c0c0', '#ab47bc'],
                    borderColor: 'var(--border-color)',
                    borderWidth: 1,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        ticks: { color: '#9fa0b6', font: { family: 'Outfit' } },
                        grid: { display: false }
                    },
                    y: {
                        ticks: { color: '#9fa0b6', font: { family: 'Outfit' }, stepSize: 1 },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }
}

// Render Engagement Live Poll Results chart
function renderPollChart() {
    if (typeof Chart === 'undefined') return;

    const pollCanvas = document.getElementById('chart-polls');
    if (!pollCanvas) return;

    if (chartPollsRef) {
        chartPollsRef.destroy();
    }

    const votes = pollData.votes || {};
    const labels = Object.keys(votes);
    const counts = Object.values(votes);

    chartPollsRef = new Chart(pollCanvas, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                data: counts,
                backgroundColor: 'rgba(0, 242, 254, 0.4)',
                borderColor: 'var(--cyan)',
                borderWidth: 2,
                borderRadius: 5
            }]
        },
        options: {
            indexAxis: 'y', // Horizontal bars
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    ticks: { color: '#9fa0b6', font: { family: 'Outfit' } },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                },
                y: {
                    ticks: { color: '#9fa0b6', font: { family: 'Outfit', size: 10 } },
                    grid: { display: false }
                }
            }
        }
    });
}
