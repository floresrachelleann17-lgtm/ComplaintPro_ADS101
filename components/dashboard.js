
window.renderDashboard = async function () {
    const root = window.app;
    const esc = window.esc;
    const role = window.CURRENT_ROLE || '';

    try {
        const data = await window.api('dashboard');

        const isAdmin = role === 'Admin';
        const isOfficer = role === 'Officer';

        const recent = Array.isArray(data.recent) ? data.recent : [];
        const hearings = Array.isArray(data.hearings) ? data.hearings : [];
        const overdue = Array.isArray(data.overdue_schedules)
            ? data.overdue_schedules
            : [];

        function formatDate(value, includeTime = true) {
            if (!value) return 'Not specified';

            const date = new Date(String(value).replace(' ', 'T'));
            if (isNaN(date.getTime())) return esc(value);

            return date.toLocaleString('en-US', includeTime
                ? {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit'
                }
                : {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                }
            );
        }

        function overdueDuration(value) {
            const scheduled = new Date(String(value).replace(' ', 'T'));

            if (isNaN(scheduled.getTime())) {
                return 'Past schedule — action required';
            }

            const minutes = Math.floor(
                (Date.now() - scheduled.getTime()) / 60000
            );

            const days = Math.floor(minutes / 1440);
            const hours = Math.floor((minutes % 1440) / 60);

            if (days > 0) {
                return `${days} day${days === 1 ? '' : 's'} past schedule — action required`;
            }

            if (hours > 0) {
                return `${hours} hour${hours === 1 ? '' : 's'} past schedule — action required`;
            }

            return 'Less than an hour past schedule — action required';
        }

        function statusBadge(status) {
            const styles = {
                'Pending': 'background:#e8f0ff;color:#245ca8;',
                'Under Review': 'background:#e8f0ff;color:#245ca8;',
                'Scheduled for Hearing': 'background:#f0eaff;color:#6742a5;',
                'Under Mediation': 'background:#fff1d9;color:#a76500;',
                'Resolved': 'background:#e6f4e9;color:#26733b;',
                'Dismissed': 'background:#eee;color:#555;'
            };

            return `
                <span style="
                    display:inline-block;
                    padding:5px 10px;
                    border-radius:16px;
                    font-size:12px;
                    font-weight:600;
                    white-space:nowrap;
                    ${styles[status] || 'background:#eee;color:#555;'}
                ">
                    ${esc(status || 'Unknown')}
                </span>
            `;
        }

        
function openComplaintButton(id, label = 'View') {
    const complaintId = Number(id);

    if (!Number.isInteger(complaintId) || complaintId <= 0) {
        return '';
    }

    return `
        <button
            type="button"
            onclick="window.viewComplaint(${complaintId})"
            title="View complaint"
            style="
                border:1px solid #267a42;
                background:#267a42;
                color:#ffffff;
                font-size:12px;
                font-weight:600;
                padding:6px 13px;
                border-radius:20px;
                cursor:pointer;
                white-space:nowrap;
                transition:background .2s;
            "
            onmouseover="this.style.background='#195d30'"
            onmouseout="this.style.background='#267a42'"
        >
            ${label}
        </button>
    `;
}


        /* =========================
           DASHBOARD STATISTICS
        ========================= */

        const statistics = [
            ['Total Complaints', data.total, '▤', '#e6f4ed', '#16845a'],
            ['Pending', data.pending, '⌛', '#fff3dc', '#c58a16'],
            ['Under Review', data.review, '▱', '#e8f3fa', '#1686b5'],
            ['Hearing', data.hearing, '⚖', '#f0eaff', '#7446b5'],
            ['Mediation', data.mediation, '🤝', '#fff0e2', '#d77b21'],
            ['Resolved', data.resolved, '✓', '#e6f4e9', '#278044']
        ];

        const statisticsHTML = statistics.map(item => `
            <div class="card cp-stat-card">
                <div class="cp-stat-icon" style="
                    background:${item[3]};
                    color:${item[4]};
                ">
                    ${item[2]}
                </div>

                <div class="cp-stat-copy">
                    <span>${esc(item[0])}</span>
                    <strong>${Number(item[1] || 0).toLocaleString()}</strong>
                </div>
            </div>
        `).join('');

        /* =========================
           OVERDUE SCHEDULES
        ========================= */

        const overdueHTML = overdue.length
            ? overdue.map(item => `
                <div class="cp-overdue-item">

                    <div class="cp-overdue-icon">▦</div>

                    <div class="cp-overdue-content">

                        <div class="cp-overdue-heading">
                            <strong>
                                Overdue ${esc(item.schedule_type)}
                            </strong>

                            ${statusBadge(item.status)}
                        </div>

                        <strong class="cp-tracking">
                            ${esc(item.tracking_code || 'Complaint')}
                        </strong>

                        <div class="cp-detail">
                            Complainant:
                            ${esc(item.resident_name || 'Not available')}
                        </div>

                        <div class="cp-detail">
                            Scheduled ${esc(item.schedule_type)}:
                            ${formatDate(item.scheduled_at)}
                        </div>

                        <div class="cp-detail">
                            Assigned Officer:
                            ${esc(item.officer_name || 'Not assigned')}
                        </div>

                        <div class="cp-overdue-warning">
                            ⚠ ${overdueDuration(item.scheduled_at)}
                        </div>

                    </div>

                    ${openComplaintButton(item.complaint_id)}

                </div>
            `).join('')
            : `
                <div class="cp-empty">
                    <strong style="color:#237344;">✓ No overdue schedules</strong>
                    <p>No past hearing or mediation schedules need attention.</p>
                </div>
            `;

        /* =========================
           UPCOMING HEARINGS
        ========================= */

        const hearingsHTML = hearings.length
            ? hearings.map(item => `
                <div class="cp-upcoming-item">

                    <div class="cp-upcoming-icon">▦</div>

                    <div class="cp-upcoming-content">
                        <strong>${esc(item.tracking_code || '')}</strong>
                        <span>${esc(item.title || '')}</span>
                        <span>${esc(item.resident_name || 'Not available')}</span>
                        <strong>${formatDate(item.hearing_date)}</strong>
                    </div>

                    ${openComplaintButton(item.complaint_id)}

                </div>
            `).join('')
            : `
                <div class="cp-empty">
                    No upcoming hearings.
                </div>
            `;

        /* =========================
           APPROVAL REQUESTS
        ========================= */

        const approvalHTML = isAdmin ? `
            <div class="card cp-side-card">

                <div class="cp-side-heading">
                    <div class="cp-side-icon">▧</div>

                    <div>
                        <h3>Approval Requests</h3>
                        <p>Requests awaiting Administrator review.</p>
                    </div>
                </div>

                ${
                    Number(data.approval_requests || 0) > 0
                    ? `
                        <button
                            type="button"
                            class="cp-approval-summary"
                            onclick="load('requests')"
                        >
                            <strong>
                                ${Number(data.approval_requests)}
                                pending request(s)
                            </strong>

                            <span>Click to review approval requests.</span>
                        </button>
                    `
                    : `
                        <div class="cp-approval-summary">
                            <strong style="color:#237344;">
                                ✓ No pending approval requests
                            </strong>

                            <span>All requests have been processed.</span>
                        </div>
                    `
                }

            </div>
        ` : '';

        /* =========================
           RECENT COMPLAINTS
        ========================= */

       function renderRecentRows(records, searching = false) {

    return records.length

        ? records.map(item => `
            <tr>

                <td>
                    <strong>
                        ${esc(item.tracking_code || '')}
                    </strong>
                </td>

                <td>${esc(item.title || '')}</td>

                <td>${esc(item.resident_name || '')}</td>

                <td>${statusBadge(item.status)}</td>

                <td>${formatDate(item.created_at, false)}</td>

                <td>
                    ${openComplaintButton(
                        item.complaint_id,
                        'View'
                    )}
                </td>

            </tr>
        `).join('')

        : `
            <tr>
                <td colspan="6" class="cp-table-empty">
                    ${searching
                        ? 'No matching complaints found.'
                        : 'No recent complaints found.'}
                </td>
            </tr>
        `;
}

const recentHTML = renderRecentRows(recent);

        /* =========================
           RENDER DASHBOARD
        ========================= */

        root.innerHTML = `
            <style>
                .cp-dashboard {
                    width:100%;
                }

                /* Six compact cards in one row */
                .cp-stat-grid {
                    display:grid;
                    grid-template-columns:repeat(6,minmax(0,1fr));
                    gap:10px;
                    margin-bottom:18px;
                }

                .cp-stat-card {
                    display:flex;
                    align-items:center;
                    gap:10px;
                    min-width:0;
                    min-height:82px;
                    padding:12px !important;
                }

                .cp-stat-icon {
                    width:42px;
                    height:42px;
                    min-width:42px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    border-radius:10px;
                    font-size:22px;
                }

                .cp-stat-copy {
                    min-width:0;
                }

                .cp-stat-copy span {
                    display:block;
                    font-size:12px;
                    color:#66736b;
                    line-height:1.25;
                }

                .cp-stat-copy strong {
                    display:block;
                    font-size:24px;
                    line-height:1.2;
                    margin-top:3px;
                }

                /* Main dashboard: left panel and stacked right panels */
                .cp-main-grid {
                    display:grid;
                    grid-template-columns:minmax(0,1.15fr) minmax(280px,.9fr);
                    gap:16px;
                    align-items:stretch;
                    margin-bottom:18px;
                }

                .cp-urgent-card {
                    height:100%;
                    border:1px solid #e6bcbc;
                }

                .cp-right-column {
                    display:grid;
                    grid-template-rows:1fr 1fr;
                    gap:14px;
                    height:100%;
                    min-width:0;
                }

                .cp-side-card {
                    height:100%;
                    min-width:0;
                }

                .cp-panel-heading,
                .cp-side-heading {
                    display:flex;
                    align-items:center;
                    gap:11px;
                    margin-bottom:12px;
                }

                .cp-panel-heading h3,
                .cp-side-heading h3 {
                    margin:0 0 4px;
                    font-size:18px;
                }

                .cp-panel-heading p,
                .cp-side-heading p {
                    margin:0;
                    font-size:13px;
                    color:#66736b;
                }

                .cp-panel-icon,
                .cp-side-icon {
                    width:42px;
                    height:42px;
                    min-width:42px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    border-radius:10px;
                    background:#ffeded;
                    color:#c62828;
                    font-size:23px;
                }

                .cp-side-icon {
                    background:#e8f4ed;
                    color:#237344;
                }

                .cp-urgent-heading {
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    gap:10px;
                    flex-wrap:wrap;
                }

                .cp-pending-pill {
                    padding:7px 11px;
                    border-radius:18px;
                    background:#ffeded;
                    color:#c62828;
                    font-size:12px;
                    font-weight:700;
                    white-space:nowrap;
                }

                .cp-overdue-item {
                    display:flex;
                    align-items:flex-start;
                    gap:11px;
                    padding:12px;
                    margin-top:8px;
                    border:1px solid #f1dada;
                    border-radius:10px;
                    background:#fffafa;
                }

                .cp-overdue-icon,
                .cp-upcoming-icon {
                    width:42px;
                    height:42px;
                    min-width:42px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    border-radius:10px;
                    background:#ffeded;
                    color:#d32f2f;
                    font-size:22px;
                }

                .cp-overdue-content {
                    flex:1;
                    min-width:0;
                }

                .cp-overdue-heading {
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    gap:8px;
                    flex-wrap:wrap;
                    margin-bottom:3px;
                }

                .cp-overdue-heading > strong {
                    color:#205d38;
                }

                .cp-tracking {
                    display:block;
                    margin-bottom:3px;
                }

                .cp-detail {
                    font-size:13px;
                    line-height:1.5;
                    color:#46534c;
                }

                .cp-overdue-warning {
                    margin-top:6px;
                    color:#c62828;
                    font-size:13px;
                    font-weight:700;
                }

                .cp-upcoming-item {
                    display:flex;
                    align-items:center;
                    gap:10px;
                    padding:11px;
                    margin-top:8px;
                    border:1px solid #e5eae6;
                    border-radius:9px;
                }

                .cp-upcoming-icon {
                    background:#e8f4ed;
                    color:#237344;
                }

                .cp-upcoming-content {
                    flex:1;
                    min-width:0;
                    display:flex;
                    flex-direction:column;
                    gap:3px;
                    font-size:13px;
                }

                .cp-upcoming-content strong {
                    color:#205d38;
                }

                .cp-approval-summary {
                    display:flex;
                    flex-direction:column;
                    gap:5px;
                    width:100%;
                    padding:12px;
                    border:1px solid #e5eae6;
                    border-radius:9px;
                    background:#f8faf8;
                    text-align:left;
                    font-size:13px;
                }

                button.cp-approval-summary {
                    cursor:pointer;
                }

                .cp-approval-summary span {
                    color:#66736b;
                }

                .cp-empty {
                    padding:14px;
                    color:#66736b;
                    font-size:13px;
                    border:1px solid #e5eae6;
                    border-radius:9px;
                    margin-top:8px;
                }

                .cp-empty p {
                    margin:4px 0 0;
                }

                .cp-recent-heading {
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    gap:12px;
                    margin-bottom:12px;
                }

                .cp-recent-heading h3 {
                    margin:0 0 4px;
                }

                .cp-recent-heading p {
                    margin:0;
                    font-size:13px;
                    color:#66736b;
                }

                .cp-view-all {
                    border:0;
                    border-radius:8px;
                    background:#21832c;
                    color:#fff;
                    padding:9px 13px;
                    font-weight:600;
                    cursor:pointer;
                }

                .cp-table-wrap {
                    overflow-x:auto;
                }

                .cp-recent-table {
                    width:100%;
                    min-width:650px;
                    border-collapse:collapse;
                }

                .cp-recent-table th,
                .cp-recent-table td {
                    padding:11px;
                    text-align:left;
                    border-bottom:1px solid #e8eeea;
                    font-size:13px;
                }

                .cp-recent-table th {
                    background:#f1f4f2;
                    color:#46554d;
                }

                .cp-table-empty {
                    text-align:center !important;
                    padding:20px !important;
                }

                /* Smaller screens */
                @media (max-width:1100px) {
                    .cp-stat-grid {
                        gap:7px;
                    }

                    .cp-stat-card {
                        gap:7px;
                        padding:9px !important;
                    }

                    .cp-stat-icon {
                        width:34px;
                        height:34px;
                        min-width:34px;
                        font-size:18px;
                    }

                    .cp-stat-copy span {
                        font-size:11px;
                    }

                    .cp-stat-copy strong {
                        font-size:21px;
                    }
                }

                @media (max-width:850px) {
                    .cp-main-grid {
                        grid-template-columns:1fr;
                    }

                    .cp-right-column {
                        grid-template-rows:auto;
                    }
                }

                @media (max-width:600px) {
                    .cp-stat-grid {
                        grid-template-columns:repeat(3,minmax(0,1fr));
                    }

                    .cp-stat-card {
                        min-height:70px;
                    }

                    .cp-recent-heading {
                        align-items:flex-start;
                        flex-direction:column;
                    }
                }
            </style>

            <div class="cp-dashboard">

                <!-- Dashboard heading -->
                <div style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:12px;
                    flex-wrap:wrap;
                    margin-bottom:18px;
                ">
                    <div>
                        <h2 style="margin:0 0 5px;color:#205d38;">
                            ${isAdmin ? 'Administrator' : isOfficer ? 'Officer' : 'Secretary'} Dashboard
                        </h2>

                        <p style="margin:0;color:#66736b;">
                            Monitor complaints, approvals, schedules, and system activity.
                        </p>
                    </div>

                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        ${
                            !isOfficer
                            ? `
                                <button class="btn" type="button" onclick="window.openComplaint()">
                                    + Add Complaint
                                </button>
                            `
                            : ''
                        }

                        <button class="btn" type="button" onclick="load('complaints')">
                            View Complaints
                        </button>
                    </div>
                </div>

                <!-- Six statistics in one horizontal row -->
                <div class="cp-stat-grid">
                    ${statisticsHTML}
                </div>

                <!-- Main panels -->
                <div class="cp-main-grid">

                    <!-- Urgent schedules on the left -->
                    <section class="card cp-urgent-card">

                        <div class="cp-urgent-heading">
                            <div class="cp-panel-heading">
                                <span class="cp-panel-icon">⚠</span>

                                <div>
                                    <h3>Urgent Schedule &amp; Action Items</h3>
                                    <p>Important activities that may need attention.</p>
                                </div>
                            </div>

                            <span class="cp-pending-pill">
                                ${overdue.length} Pending Action${overdue.length === 1 ? '' : 's'}
                            </span>
                        </div>

                        ${overdueHTML}

                    </section>

                    <!-- Upcoming hearings and approvals on the right -->
                    <div class="cp-right-column">

                        <section class="card cp-side-card">

                            <div class="cp-side-heading">
                                <span class="cp-side-icon">▦</span>

                                <div>
                                    <h3>Upcoming Hearings</h3>
                                    <p>Next scheduled complaint hearings.</p>
                                </div>
                            </div>

                            ${hearingsHTML}

                        </section>

                        ${approvalHTML}

                    </div>

                </div>

               <!-- Recent complaints -->

<section class="card">

    <div class="cp-recent-heading"
         style="flex-wrap:wrap;">

        <div>

            <h3>▤ Recent Complaints</h3>

            <p id="cpRecentDescription">
                Latest complaint records in the system.
            </p>

        </div>

        <div style="
            display:flex;
            align-items:center;
            gap:8px;
            flex-wrap:wrap;
            max-width:100%;
        ">

            <div style="
                display:flex;
                align-items:center;
                gap:8px;
                border:1px solid #d1d5db;
                border-radius:8px;
                padding:0 10px;
                background:#ffffff;
                max-width:100%;
                box-sizing:border-box;
            ">

                <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#66736b"
                    stroke-width="2"
                    stroke-linecap="round"
                    aria-hidden="true"
                >
                    <circle cx="11" cy="11" r="7"/>
                    <path d="m20 20-4-4"/>
                </svg>

                <input
                    type="search"
                    id="cpRecentSearch"
                    placeholder="Search complaints..."
                    aria-label="Search complaints"
                    autocomplete="off"
                    style="
                        width:190px;
                        min-width:0;
                        max-width:100%;
                        height:36px;
                        padding:0;
                        border:0;
                        outline:none;
                        background:transparent;
                        font-size:13px;
                        box-shadow:none;
                    "
                >

            </div>

            <button
                class="cp-view-all"
                type="button"
                onclick="load('complaints')"
            >
                View All →
            </button>

        </div>

    </div>

    <div class="cp-table-wrap">

        <table class="cp-recent-table">

            <thead>
                <tr>
                    <th>Tracking No.</th>
                    <th>Complaint</th>
                    <th>Complainant</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Action</th>
                </tr>
            </thead>

            <tbody id="cpRecentTableBody">

                ${recentHTML}

            </tbody>

        </table>

    </div>

</section>

            </div>
        `;

        /* =========================
   DASHBOARD COMPLAINT SEARCH
   ========================= */

const searchInput = document.getElementById(
    'cpRecentSearch'
);

const recentTableBody = document.getElementById(
    'cpRecentTableBody'
);

const recentDescription = document.getElementById(
    'cpRecentDescription'
);

let searchTimer = null;
let searchVersion = 0;
let allComplaints = null;
let searchRequest = null;


async function getSearchComplaints() {

    if (allComplaints !== null) {
        return allComplaints;
    }

    if (!searchRequest) {

        searchRequest = window.api('complaints')
            .then(records => {

                if (!Array.isArray(records)) {
                    throw new Error(
                        'Invalid complaint records.'
                    );
                }

                allComplaints = records;

                return allComplaints;

            })
            .finally(() => {
                searchRequest = null;
            });
    }

    return searchRequest;
}


searchInput.addEventListener('input', function () {

    clearTimeout(searchTimer);

    const version = ++searchVersion;

    const query = searchInput.value
        .trim()
        .toLowerCase();


    // Restore recent complaints when search is empty.

    if (!query) {

        recentTableBody.innerHTML =
            renderRecentRows(recent);

        recentDescription.textContent =
            'Latest complaint records in the system.';

        return;
    }


    recentDescription.textContent =
        'Searching complaints...';


    searchTimer = setTimeout(async () => {

        try {

            const records = await getSearchComplaints();


            // Ignore outdated searches or closed dashboards.

            if (
                version !== searchVersion ||
                !searchInput.isConnected
            ) {
                return;
            }


            const matches = records.filter(item => {

                const fields = [

                    item.tracking_code,

                    item.title,

                    item.resident_name,

                    item.status

                ];

                return fields.some(value =>

                    String(value ?? '')
                        .toLowerCase()
                        .includes(query)

                );
            });


            recentTableBody.innerHTML =
                renderRecentRows(matches, true);


            recentDescription.textContent =
                `${matches.length} matching complaint${
                    matches.length === 1 ? '' : 's'
                } found.`;

        } catch (error) {

            if (
                version !== searchVersion ||
                !searchInput.isConnected
            ) {
                return;
            }

            console.error(
                'Complaint search error:',
                error
            );

            recentDescription.textContent =
                'Unable to search complaints.';

            recentTableBody.innerHTML = `
                <tr>
                    <td colspan="6"
                        class="cp-table-empty">
                        Unable to load search results.
                        Please try again.
                    </td>
                </tr>
            `;
        }

    }, 250);

});

    } catch (error) {
        console.error('Dashboard error:', error);

        root.innerHTML = `
            <div class="card">
                <h3>Unable to Load Dashboard</h3>
                <p>${esc(error.message || 'Something went wrong.')}</p>

                <button
                    class="btn"
                    type="button"
                    onclick="window.renderDashboard()"
                >
                    Try Again
                </button>
            </div>
        `;
    }
};
