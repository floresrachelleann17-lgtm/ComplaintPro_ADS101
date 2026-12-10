window.renderComplaints = async function (filter = 'All Active') {

    const root = document.getElementById('app');

    const escape = value =>
        String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[char]));

    try {

        const records = await api('complaints');

        const isOfficer = CURRENT_ROLE === 'Officer';

        const pageSize = 10;

        let currentPage = 1;

        const activeStatuses = [
            'All Active',
            'Pending',
            'Under Review',
            'Scheduled for Hearing',
            'Under Mediation'
        ];

        const historyStatuses = [
            'Resolved',
            'Dismissed'
        ];

        const isActive = complaint =>
            !historyStatuses.includes(complaint.status);

        const count = status =>
            records.filter(complaint =>
                status === 'All Active'
                    ? isActive(complaint)
                    : complaint.status === status
            ).length;

        const statusColors = {
            'Pending': ['#fef3c7', '#92400e'],
            'Under Review': ['#dbeafe', '#1e40af'],
            'Scheduled for Hearing': ['#ede9fe', '#6d28d9'],
            'Under Mediation': ['#ffedd5', '#9a3412'],
            'Resolved': ['#dcfce7', '#166534'],
            'Dismissed': ['#fee2e2', '#991b1b']
        };

        const statusBadge = status => {

            const colors = statusColors[status]
                || ['#f1f5f9', '#475569'];

            return `
                <span class="cp-status-badge"
                    style="
                        background:${colors[0]};
                        color:${colors[1]};
                    ">
                    ${escape(status)}
                </span>
            `;
        };

        const summaryCards = [
            ['All Active', 'Active Complaints', '#205a39'],
            ['Pending', 'Pending', '#92400e'],
            ['Under Review', 'Under Review', '#1e40af'],
            ['Scheduled for Hearing', 'For Hearing', '#6d28d9'],
            ['Under Mediation', 'Under Mediation', '#9a3412'],
            ['Resolved', 'Resolved', '#166534']
        ];

        const descriptions = {
            'All Active': 'Manage and monitor ongoing complaints.',
            'Pending': 'Complaints awaiting initial review.',
            'Under Review': 'Complaints currently being reviewed.',
            'Scheduled for Hearing': 'Complaints with hearing schedules.',
            'Under Mediation': 'Complaints undergoing mediation.',
            'Resolved': 'Previously resolved complaints.',
            'Dismissed': 'Complaints that have been dismissed.'
        };

        const filterButton = status => `

            <button
                type="button"
                data-complaint-filter="${escape(status)}"
                class="cp-filter-button ${
                    filter === status ? 'active' : ''
                }"
            >

                <span>${escape(status)}</span>

                <span class="cp-filter-count">
                    ${count(status)}
                </span>

            </button>
        `;

        root.innerHTML = `

            <style>

                .cp-summary-grid {
                    display: grid;
                    grid-template-columns: repeat(6, 1fr);
                    gap: 12px;
                    margin-bottom: 20px;
                }

                .cp-summary-card {
                    background: white;
                    border: 1px solid #dce5dd;
                    border-radius: 10px;
                    padding: 17px;
                    text-align: left;
                    cursor: pointer;
                    transition: .15s;
                }

                .cp-summary-card:hover {
                    border-color: #70a55b;
                    background: #f8faf8;
                }

                .cp-summary-card.selected {
                    border-color: #205a39;
                    box-shadow: inset 0 0 0 1px #205a39;
                }

                .cp-summary-label {
                    color: #64748b;
                    font-size: 12px;
                    line-height: 1.5;
                }

                .cp-summary-value {
                    font-size: 29px;
                    font-weight: 700;
                    margin-top: 7px;
                }

                .cp-complaint-layout {
                    display: grid;
                    grid-template-columns: 220px minmax(0, 1fr);
                    gap: 18px;
                    align-items: start;
                }

                .cp-filter-panel {
                    background: white;
                    border: 1px solid #dce5dd;
                    border-radius: 10px;
                    padding: 14px;
                }

                .cp-filter-heading {
                    color: #64748b;
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: .6px;
                    margin: 12px 8px;
                }

                .cp-filter-button {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                    width: 100%;
                    border: 0;
                    background: transparent;
                    padding: 11px 9px;
                    margin-bottom: 3px;
                    border-radius: 6px;
                    text-align: left;
                    color: #374151;
                    font-size: 13px;
                    cursor: pointer;
                }

                .cp-filter-button:hover {
                    background: #f3f6f3;
                }

                .cp-filter-button.active {
                    background: #e8f3eb;
                    color: #205a39;
                    font-weight: 600;
                }

                .cp-filter-count {
                    background: #f1f5f9;
                    border-radius: 5px;
                    padding: 3px 7px;
                    font-size: 11px;
                }

                .cp-filter-button.active .cp-filter-count {
                    background: #d3e8d8;
                }

                .cp-list-card {
                    min-width: 0;
                    padding: 22px;
                }

                .cp-list-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    flex-wrap: wrap;
                }

                .cp-list-header h2 {
                    margin: 0;
                }

                .cp-muted {
                    color: #64748b;
                    font-size: 12px;
                    line-height: 1.5;
                }

                .cp-search-row {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin: 20px 0 16px;
                }

                .cp-search-input {
                    width: 100%;
                    min-width: 0;
                    box-sizing: border-box;
                    border: 1px solid #d1d5db;
                    background: #f8faf9;
                    border-radius: 7px;
                    padding: 11px 13px;
                    font-size: 13px;
                }

                .cp-search-input:focus {
                    outline: none;
                    border-color: #205a39;
                }

                .cp-table-scroll {
                    overflow-x: auto;
                }

                .cp-complaint-table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 13px;
                }

                .cp-complaint-table th {
                    background: #edf4ee;
                    color: #205a39;
                    text-align: left;
                    padding: 13px 11px;
                    white-space: nowrap;
                }

                .cp-complaint-table td {
                    padding: 16px 11px;
                    border-bottom: 1px solid #e5e7eb;
                    vertical-align: middle;
                }

                .cp-complaint-table tr:hover td {
                    background: #f8faf9;
                }

                .cp-tracking {
                    color: #205a39;
                    font-weight: 600;
                    white-space: nowrap;
                }

                .cp-status-badge {
                    display: inline-block;
                    padding: 6px 9px;
                    border-radius: 6px;
                    font-size: 11px;
                    font-weight: 600;
                    white-space: nowrap;
                }

                .cp-row-actions {
                    display: flex;
                    gap: 6px;
                    align-items: center;
                    white-space: nowrap;
                }

                .cp-list-footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    flex-wrap: wrap;
                    margin-top: 18px;
                }

                .cp-page-buttons {
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    flex-wrap: wrap;
                }

                .cp-page-button {
                    border: 1px solid #d1d5db;
                    background: white;
                    border-radius: 6px;
                    padding: 8px 12px;
                    cursor: pointer;
                    font-size: 12px;
                }

                .cp-page-button:disabled {
                    opacity: .45;
                    cursor: not-allowed;
                }

                @media (max-width: 1200px) {

                    .cp-summary-grid {
                        grid-template-columns: repeat(3, 1fr);
                    }

                }

                @media (max-width: 800px) {

                    .cp-complaint-layout {
                        grid-template-columns: 1fr;
                    }

                    .cp-filter-panel {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 5px;
                    }

                    .cp-filter-heading {
                        width: 100%;
                    }

                    .cp-filter-button {
                        width: auto;
                    }

                }

                @media (max-width: 500px) {

                    .cp-summary-grid {
                        grid-template-columns: repeat(2, 1fr);
                    }

                    .cp-list-card {
                        padding: 14px;
                    }

                }

            </style>

            <div class="cp-summary-grid">

                ${summaryCards.map(([status, label, color]) => `

                    <button
                        type="button"
                        data-complaint-filter="${escape(status)}"
                        class="cp-summary-card ${
                            filter === status ? 'selected' : ''
                        }"
                    >

                        <div class="cp-summary-label">
                            ${escape(label)}
                        </div>

                        <div
                            class="cp-summary-value"
                            style="color:${color};"
                        >
                            ${count(status)}
                        </div>

                    </button>

                `).join('')}

            </div>

            <div class="cp-complaint-layout">

                <aside class="cp-filter-panel">

                    <div class="cp-filter-heading">
                        ACTIVE COMPLAINTS
                    </div>

                    ${activeStatuses.map(filterButton).join('')}

                    <div style="
                        border-top:1px solid #e5e7eb;
                        margin:14px 0;
                    "></div>

                    <div class="cp-filter-heading">
                        COMPLAINT HISTORY
                    </div>

                    ${historyStatuses.map(filterButton).join('')}

                </aside>

                <div class="card cp-list-card">

                    <div class="cp-list-header">

                        <div>

                            <h2>${escape(filter)}</h2>

                            <p class="cp-muted">
                                ${escape(descriptions[filter] || '')}
                            </p>

                        </div>

                        ${!isOfficer ? `

                            <button
                                class="btn"
                                type="button"
                                onclick="openComplaint()"
                            >
                                + Add Complaint
                            </button>

                        ` : ''}

                    </div>

                    <div class="cp-search-row">

                        <input
                            id="cpComplaintSearch"
                            class="cp-search-input"
                            placeholder="Search tracking code, title, complainant or officer..."
                        >

                        <button
                            type="button"
                            class="btn secondary"
                            id="cpClearSearch"
                        >
                            Clear
                        </button>

                    </div>

                    <div class="cp-table-scroll">

                        <table class="cp-complaint-table">

                            <thead>

                                <tr>
                                    <th>Tracking Code</th>
                                    <th>Complaint Title</th>
                                    <th>Complainant</th>
                                    <th>Status</th>
                                    <th>Assigned Officer</th>
                                    <th>Action</th>
                                </tr>

                            </thead>

                            <tbody id="cpComplaintRows">
                            </tbody>

                        </table>

                    </div>

                    <div class="cp-list-footer">

                        <span
                            class="cp-muted"
                            id="cpComplaintPageInfo"
                        ></span>

                        <div
                            class="cp-page-buttons"
                            id="cpComplaintPages"
                        ></div>

                    </div>

                </div>

            </div>

        `;

        const search =
            document.getElementById('cpComplaintSearch');

        const tbody =
            document.getElementById('cpComplaintRows');

        const pageInfo =
            document.getElementById('cpComplaintPageInfo');

        const pageButtons =
            document.getElementById('cpComplaintPages');

        function renderRows() {

            const keyword =
                search.value.trim().toLowerCase();

            const filtered = records.filter(complaint => {

                const matchesStatus =
                    filter === 'All Active'
                        ? isActive(complaint)
                        : complaint.status === filter;

                const searchable = [
                    complaint.tracking_code,
                    complaint.title,
                    complaint.resident_name,
                    complaint.officer_name || 'Unassigned',
                    complaint.status
                ].join(' ').toLowerCase();

                return matchesStatus &&
                    (!keyword || searchable.includes(keyword));

            });

            const totalPages = Math.max(
                1,
                Math.ceil(filtered.length / pageSize)
            );

            currentPage = Math.min(
                currentPage,
                totalPages
            );

            const start =
                (currentPage - 1) * pageSize;

            const pageRecords = filtered.slice(
                start,
                start + pageSize
            );

            tbody.innerHTML = pageRecords.length

                ? pageRecords.map(complaint => `

                    <tr>

                        <td class="cp-tracking">
                            ${escape(complaint.tracking_code)}
                        </td>

                        <td>
                            <strong>
                                ${escape(complaint.title)}
                            </strong>
                        </td>

                        <td>
                            ${escape(complaint.resident_name)}
                        </td>

                        <td>
                            ${statusBadge(complaint.status)}
                        </td>

                        <td>
                            ${escape(
                                complaint.officer_name ||
                                'Unassigned'
                            )}
                        </td>

                        <td>

                            <div class="cp-row-actions">

                                <button
                                    type="button"
                                    class="btn small"
                                    onclick="viewComplaint(${Number(complaint.complaint_id)})"
                                >
                                    View
                                </button>

                                ${!isOfficer ? `

                                    <button
                                        type="button"
                                        class="btn small secondary"
                                        onclick="updateComplaint(${Number(complaint.complaint_id)})"
                                    >
                                        Update
                                    </button>

                                ` : ''}

                            </div>

                        </td>

                    </tr>

                `).join('')

                : `

                    <tr>

                        <td colspan="6"
                            style="
                                text-align:center;
                                padding:40px 15px;
                            ">

                            <strong>
                                No complaints found
                            </strong>

                            <p class="cp-muted">
                                ${keyword
                                    ? 'Try another search keyword.'
                                    : 'There are no complaints in this category.'
                                }
                            </p>

                        </td>

                    </tr>

                `;

            pageInfo.textContent = filtered.length

                ? `Showing ${start + 1}–${
                    Math.min(start + pageSize, filtered.length)
                } of ${filtered.length} complaints`

                : 'Showing 0 complaints';

            pageButtons.innerHTML = `

                <button
                    type="button"
                    class="cp-page-button"
                    id="cpPreviousPage"
                    ${currentPage === 1 ? 'disabled' : ''}
                >
                    Previous
                </button>

                <span class="cp-muted">
                    Page ${currentPage} of ${totalPages}
                </span>

                <button
                    type="button"
                    class="cp-page-button"
                    id="cpNextPage"
                    ${currentPage === totalPages ? 'disabled' : ''}
                >
                    Next
                </button>

            `;

            document.getElementById(
                'cpPreviousPage'
            ).addEventListener('click', () => {

                if (currentPage > 1) {
                    currentPage--;
                    renderRows();
                }

            });

            document.getElementById(
                'cpNextPage'
            ).addEventListener('click', () => {

                if (currentPage < totalPages) {
                    currentPage++;
                    renderRows();
                }

            });
        }

        root.querySelectorAll(
            '[data-complaint-filter]'
        ).forEach(element => {

            element.addEventListener('click', () => {

                window.renderComplaints(
                    element.dataset.complaintFilter
                );

            });

        });

        search.addEventListener('input', () => {

            currentPage = 1;
            renderRows();

        });

        document.getElementById(
            'cpClearSearch'
        ).addEventListener('click', () => {

            search.value = '';
            currentPage = 1;
            renderRows();

        });

        renderRows();

    } catch (error) {

        console.error(error);

        root.innerHTML = `

            <div class="card">

                <h2>Complaints & Residents</h2>

                <div class="error">
                    Unable to load complaints:
                    ${escape(error.message)}
                </div>

            </div>

        `;
    }
};