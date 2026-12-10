window.audit = async function () {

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

        const logs = await window.api('audit');

        const pageSize = 10;

        let currentPage = 1;
        let filteredLogs = [];

        const formatDate = value => {

            if (!value) return 'Not available';

            const date = new Date(
                String(value).replace(' ', 'T')
            );

            if (isNaN(date.getTime())) {
                return String(value);
            }

            return date.toLocaleString('en-PH', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                second: '2-digit'
            });
        };

        const localDate = value => {

            const date = new Date(value);

            return [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, '0'),
                String(date.getDate()).padStart(2, '0')
            ].join('-');
        };

        const today = localDate(new Date());

        const getActor = log =>
            log.full_name ||
            log.username ||
            (
                log.action === 'Failed login'
                    ? 'Unauthenticated user'
                    : 'System'
            );

        const getDetails = log => {

            if (!log.details) return {};

            if (typeof log.details === 'object') {
                return log.details;
            }

            try {
                return JSON.parse(log.details) || {};
            } catch {
                return {};
            }
        };

        const getSummary = log => {

            const details = getDetails(log);

            if (details.changes) {

                const changes = Object.values(
                    details.changes
                );

                if (!changes.length) {
                    return 'No actual complaint changes.';
                }

                return changes.map(change => {

                    if (change.modified) {
                        return `${change.label} modified`;
                    }

                    return `${change.label}: ${
                        change.old ?? 'Not specified'
                    } → ${
                        change.new ?? 'Not specified'
                    }`;

                }).join('; ');
            }

            if (details.proposed_changes) {

                const changes = Object.values(
                    details.proposed_changes
                );

                return changes.map(change => {

                    if (change.modification_requested) {
                        return `${change.label} modification requested`;
                    }

                    return `${change.label}: ${
                        change.proposed ?? 'Not specified'
                    }`;

                }).join('; ') || 'Update requested.';
            }

            if (details.decision) {
                return `Request #${details.request_id} ${details.decision.toLowerCase()}`;
            }

            if (details.result) {
                return details.result;
            }

            if (details.created_user_id) {
                return 'New staff account created.';
            }

            const action = String(
                log.action || ''
            ).toLowerCase();

            if (action === 'changed password') {
                return 'Account password changed.';
            }

            if (action === 'created complaint') {
                return 'New complaint registered.';
            }

            if (action === 'assigned officer') {
                return 'Officer assignment recorded.';
            }

            if (Object.keys(details).length) {
                return 'Historical activity recorded.';
            }

            return 'Activity recorded.';
        };

        const actionColor = action => {

            action = String(action).toLowerCase();

            if (
                action.includes('rejected') ||
                action.includes('failed') ||
                action.includes('deactivated')
            ) {
                return '#991b1b';
            }

            if (action.includes('requested')) {
                return '#92400e';
            }

            return '#205a39';
        };

        const actionBackground = action => {

            action = String(action).toLowerCase();

            if (
                action.includes('rejected') ||
                action.includes('failed') ||
                action.includes('deactivated')
            ) {
                return '#fee2e2';
            }

            if (action.includes('requested')) {
                return '#fef3c7';
            }

            return '#e8f3eb';
        };

        const modules = [
            ...new Set(
                logs.map(log => log.module_name)
                    .filter(Boolean)
            )
        ].sort();

        const actions = [
            ...new Set(
                logs.map(log => log.action)
                    .filter(Boolean)
            )
        ].sort();

        const todayCount = logs.filter(log =>
            String(log.created_at || '')
                .slice(0, 10) === today
        ).length;

        const staffCount = new Set(
            logs.filter(log => log.user_id)
                .map(log => String(log.user_id))
        ).size;

        root.innerHTML = `

            <style>

                .audit-summary {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 14px;
                    margin-bottom: 18px;
                }

                .audit-stat {
                    background: #fff;
                    border: 1px solid #dce5dd;
                    border-radius: 10px;
                    padding: 18px;
                }

                .audit-stat-label {
                    color: #64748b;
                    font-size: 13px;
                }

                .audit-stat-value {
                    font-size: 30px;
                    font-weight: 700;
                    color: #205a39;
                    margin-top: 6px;
                }

                .audit-filters {
                    display: grid;
                    grid-template-columns:
                        2fr 1fr 1fr 1fr auto;
                    gap: 12px;
                    align-items: end;
                    margin: 18px 0;
                }

                .audit-filters label {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    font-size: 13px;
                    font-weight: 600;
                }

                .audit-filters input,
                .audit-filters select {
                    width: 100%;
                    min-height: 40px;
                    box-sizing: border-box;
                    padding: 9px 11px;
                    border: 1px solid #d1d5db;
                    border-radius: 7px;
                    background: #f8faf9;
                    font-size: 13px;
                }

                .audit-table-wrap {
                    overflow-x: auto;
                }

                .audit-table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 13px;
                }

                .audit-table th {
                    background: #edf4ee;
                    color: #205a39;
                    text-align: left;
                    padding: 13px;
                    white-space: nowrap;
                }

                .audit-table td {
                    padding: 14px 13px;
                    border-bottom: 1px solid #e5e7eb;
                    vertical-align: middle;
                }

                .audit-table tr:hover td {
                    background: #f8faf9;
                }

                .audit-action {
                    display: inline-block;
                    border-radius: 6px;
                    padding: 5px 9px;
                    font-size: 12px;
                    font-weight: 600;
                }

                .audit-secondary {
                    color: #64748b;
                    font-size: 12px;
                    margin-top: 5px;
                    line-height: 1.5;
                }

                .audit-pagination {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    margin-top: 18px;
                    flex-wrap: wrap;
                }

                .audit-page-buttons {
                    display: flex;
                    gap: 6px;
                    align-items: center;
                    flex-wrap: wrap;
                }

                .audit-page-btn {
                    border: 1px solid #d1d5db;
                    border-radius: 6px;
                    padding: 7px 12px;
                    background: white;
                    cursor: pointer;
                }

                .audit-page-btn.active {
                    background: #205a39;
                    color: white;
                    border-color: #205a39;
                }

                .audit-page-btn:disabled {
                    opacity: .45;
                    cursor: not-allowed;
                }

                .audit-detail-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                }

                .audit-detail-field {
                    background: #f8faf9;
                    border: 1px solid #e2e8e3;
                    border-radius: 7px;
                    padding: 12px;
                    overflow-wrap: anywhere;
                }

                .audit-detail-label {
                    color: #64748b;
                    font-size: 12px;
                    margin-bottom: 5px;
                }

                .audit-detail-value {
                    font-weight: 600;
                    font-size: 14px;
                }

                .audit-change {
                    padding: 12px;
                    border-bottom: 1px solid #e5e7eb;
                    overflow-wrap: anywhere;
                }

                .audit-old {
                    color: #991b1b;
                    background: #fef2f2;
                    padding: 9px;
                    border-radius: 6px;
                }

                .audit-new {
                    color: #205a39;
                    background: #edf7ef;
                    padding: 9px;
                    border-radius: 6px;
                }

                @media (max-width: 900px) {

                    .audit-filters {
                        grid-template-columns:
                            repeat(2, 1fr);
                    }

                }

                @media (max-width: 600px) {

                    .audit-summary,
                    .audit-filters,
                    .audit-detail-grid {
                        grid-template-columns: 1fr;
                    }

                }

            </style>

            <div class="audit-summary">

                <div class="audit-stat">
                    <div class="audit-stat-label">
                        Total Logs
                    </div>
                    <div class="audit-stat-value">
                        ${logs.length}
                    </div>
                </div>

                <div class="audit-stat">
                    <div class="audit-stat-label">
                        Today's Activities
                    </div>
                    <div class="audit-stat-value">
                        ${todayCount}
                    </div>
                </div>

                <div class="audit-stat">
                    <div class="audit-stat-label">
                        Staff Recorded
                    </div>
                    <div class="audit-stat-value">
                        ${staffCount}
                    </div>
                </div>

            </div>

            <div class="card">

                <div style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:12px;
                ">

                    <div>

                        <h2 style="margin:0;">
                            Audit Trail
                        </h2>

                        <p class="audit-secondary">
                            Monitor system activities
                            and staff accountability.
                        </p>

                    </div>

                    <span style="
                        color:#64748b;
                        font-size:12px;
                        background:#f1f5f9;
                        padding:7px 12px;
                        border-radius:6px;
                    ">
                        Read-only
                    </span>

                </div>

                <div class="audit-filters">

                    <label>
                        Search
                        <input
                            id="auditSearch"
                            placeholder="User, action, tracking code..."
                        >
                    </label>

                    <label>
                        Module

                        <select id="auditModule">

                            <option value="">
                                All Modules
                            </option>

                            ${modules.map(module => `
                                <option value="${escape(module)}">
                                    ${escape(module)}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <label>
                        Action

                        <select id="auditAction">

                            <option value="">
                                All Actions
                            </option>

                            ${actions.map(action => `
                                <option value="${escape(action)}">
                                    ${escape(action)}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <label>
                        Date
                        <input
                            type="date"
                            id="auditDate"
                        >
                    </label>

                    <button
                        type="button"
                        class="btn"
                        id="auditReset"
                    >
                        Reset
                    </button>

                </div>

                <div class="audit-table-wrap">

                    <table class="audit-table">

                        <thead>

                            <tr>
                                <th>Date / Time</th>
                                <th>Performed By</th>
                                <th>Activity</th>
                                <th>Reference</th>
                                <th>Action</th>
                            </tr>

                        </thead>

                        <tbody id="auditTableBody">
                        </tbody>

                    </table>

                </div>

                <div class="audit-pagination">

                    <span
                        class="audit-secondary"
                        id="auditPageInfo"
                    ></span>

                    <div
                        class="audit-page-buttons"
                        id="auditPageButtons"
                    ></div>

                </div>

            </div>
        `;

        const search =
            document.getElementById('auditSearch');

        const moduleFilter =
            document.getElementById('auditModule');

        const actionFilter =
            document.getElementById('auditAction');

        const dateFilter =
            document.getElementById('auditDate');

        const tbody =
            document.getElementById('auditTableBody');

        const pageInfo =
            document.getElementById('auditPageInfo');

        const pageButtons =
            document.getElementById('auditPageButtons');

        const detailField = (label, value) => `

            <div class="audit-detail-field">

                <div class="audit-detail-label">
                    ${escape(label)}
                </div>

                <div class="audit-detail-value">
                    ${escape(value ?? 'Not available')}
                </div>

            </div>
        `;

        const yesNo = value =>
            value === true || Number(value) === 1
                ? 'Yes'
                : 'No';

        function showDetails(log) {

            const details = getDetails(log);

            let changeHTML = '';

            if (details.changes) {

                changeHTML = Object.values(
                    details.changes
                ).map(change => `

                    <div class="audit-change">

                        <strong>
                            ${escape(change.label || 'Field')}
                        </strong>

                        ${change.modified ? `

                            <p class="audit-secondary">
                                Information modified.
                                Contents protected.
                            </p>

                        ` : `

                            <div class="audit-detail-grid"
                                 style="margin-top:10px;">

                                <div class="audit-old">

                                    <small>Previous Value</small>

                                    <div>
                                        ${escape(
                                            change.old ??
                                            'Not specified'
                                        )}
                                    </div>

                                </div>

                                <div class="audit-new">

                                    <small>New Value</small>

                                    <div>
                                        ${escape(
                                            change.new ??
                                            'Not specified'
                                        )}
                                    </div>

                                </div>

                            </div>

                        `}

                    </div>

                `).join('');

                if (!changeHTML) {
                    changeHTML = `
                        <p class="audit-secondary">
                            No actual complaint changes.
                        </p>
                    `;
                }

            } else if (details.proposed_changes) {

                changeHTML = Object.values(
                    details.proposed_changes
                ).map(change => `

                    <div class="audit-change">

                        <strong>
                            ${escape(change.label || 'Field')}
                        </strong>

                        <p class="audit-secondary">

                            ${change.modification_requested
                                ? 'Modification requested. Contents protected.'
                                : 'Proposed value: ' +
                                    escape(
                                        change.proposed ??
                                        'Not specified'
                                    )
                            }

                        </p>

                    </div>

                `).join('');

            } else {

                changeHTML = `

                    <div class="audit-change">

                        ${escape(getSummary(log))}

                        ${Object.keys(details).length ? `

                            <p class="audit-secondary">
                                Historical or summary record.
                                Detailed before-and-after values
                                may not be available.
                            </p>

                        ` : ''}

                    </div>
                `;
            }

            let extraHTML = '';

            const fields = [
                ['request_id', 'Request ID'],
                ['requested_by', 'Requested By'],
                ['request_status', 'Status at Submission'],
                ['decision', 'Decision'],
                ['created_user_id', 'Created User ID'],
                ['full_name', 'Created Account Name'],
                ['role', 'Role'],
                ['role_id', 'Role ID'],
                ['result', 'Result']
            ];

            fields.forEach(([key, label]) => {

                if (
                    Object.prototype.hasOwnProperty.call(
                        details, key
                    )
                ) {
                    extraHTML += detailField(
                        label,
                        details[key]
                    );
                }

            });

            const booleanFields = [
                ['reason_provided', 'Reason Recorded'],
                ['report_submitted', 'Report Submitted'],
                ['review_notes_provided', 'Review Notes Provided'],
                ['changes_applied', 'Changes Applied']
            ];

            booleanFields.forEach(([key, label]) => {

                if (
                    Object.prototype.hasOwnProperty.call(
                        details, key
                    )
                ) {
                    extraHTML += detailField(
                        label,
                        yesNo(details[key])
                    );
                }

            });

            const dialog = modal(`

                <div class="complaint-edit">

                    <div style="
                        display:flex;
                        justify-content:space-between;
                        align-items:center;
                    ">

                        <h2 style="margin:0;">
                            Audit Log Details
                        </h2>

                        <button
                            type="button"
                            data-close-modal
                            style="
                                border:0;
                                background:none;
                                font-size:25px;
                                cursor:pointer;
                            "
                        >
                            &times;
                        </button>

                    </div>

                    <div class="edit-section">

                        <div class="edit-section-title">
                            Activity Information
                        </div>

                        <div class="edit-section-body">

                            <div class="audit-detail-grid">

                                ${detailField(
                                    'Audit ID',
                                    log.audit_id
                                )}

                                ${detailField(
                                    'Performed By',
                                    getActor(log)
                                )}

                                ${detailField(
                                    'Activity',
                                    log.action
                                )}

                                ${detailField(
                                    'Module',
                                    log.module_name
                                )}

                                ${detailField(
                                    'Reference',
                                    log.record_ref ||
                                    'Not applicable'
                                )}

                                ${detailField(
                                    'Date / Time',
                                    formatDate(log.created_at)
                                )}

                            </div>

                        </div>

                    </div>

                    ${extraHTML ? `

                        <div class="edit-section">

                            <div class="edit-section-title">
                                Additional Information
                            </div>

                            <div class="edit-section-body">

                                <div class="audit-detail-grid">
                                    ${extraHTML}
                                </div>

                            </div>

                        </div>

                    ` : ''}

                    <div class="edit-section">

                        <div class="edit-section-title">
                            Activity Details
                        </div>

                        <div class="edit-section-body">
                            ${changeHTML}
                        </div>

                    </div>

                    <div class="edit-notice">
                        Audit records are read-only.
                        Confidential complaint information
                        is not displayed.
                    </div>

                    <div class="edit-footer">

                        <button
                            class="btn"
                            type="button"
                            data-close-modal
                        >
                            Close
                        </button>

                    </div>

                </div>

            `);

            dialog.style.width = '760px';

            dialog.style.maxWidth =
                'calc(100vw - 32px)';

            dialog.style.maxHeight = '85vh';

            dialog.style.overflowY = 'auto';
        }

        function renderTable() {

            const totalPages = Math.max(
                1,
                Math.ceil(
                    filteredLogs.length / pageSize
                )
            );

            currentPage = Math.min(
                currentPage,
                totalPages
            );

            const start =
                (currentPage - 1) * pageSize;

            const pageLogs = filteredLogs.slice(
                start,
                start + pageSize
            );

            tbody.innerHTML = pageLogs.length

                ? pageLogs.map((log, index) => `

                    <tr>

                        <td>
                            ${escape(
                                formatDate(log.created_at)
                            )}
                        </td>

                        <td>
                            <strong>
                                ${escape(getActor(log))}
                            </strong>
                        </td>

                        <td>

                            <span
                                class="audit-action"
                                style="
                                    color:${actionColor(log.action)};
                                    background:${actionBackground(log.action)};
                                "
                            >
                                ${escape(log.action || '')}
                            </span>

                            <div class="audit-secondary">
                                ${escape(log.module_name || '')}
                            </div>

                        </td>

                        <td>
                            ${escape(log.record_ref || '—')}
                        </td>

                        <td>

                            <button
                                class="btn"
                                type="button"
                                data-audit-view="${index}"
                            >
                                View Details
                            </button>

                        </td>

                    </tr>

                `).join('')

                : `

                    <tr>
                        <td colspan="5"
                            style="
                                text-align:center;
                                padding:35px;
                                color:#64748b;
                            "
                        >
                            No matching audit records found.
                        </td>
                    </tr>

                `;

            tbody.querySelectorAll(
                '[data-audit-view]'
            ).forEach(button => {

                button.addEventListener('click', () => {

                    showDetails(
                        pageLogs[
                            Number(button.dataset.auditView)
                        ]
                    );

                });

            });

            pageInfo.textContent =
                filteredLogs.length

                    ? `Showing ${start + 1}–${
                        Math.min(
                            start + pageSize,
                            filteredLogs.length
                        )
                    } of ${filteredLogs.length} records`

                    : 'Showing 0 records';

            const firstPage = Math.max(
                1, currentPage - 2
            );

            const lastPage = Math.min(
                totalPages, currentPage + 2
            );

            let pages = '';

            for (
                let page = firstPage;
                page <= lastPage;
                page++
            ) {

                pages += `

                    <button
                        class="audit-page-btn ${
                            page === currentPage
                                ? 'active'
                                : ''
                        }"
                        data-page-number="${page}"
                    >
                        ${page}
                    </button>

                `;
            }

            pageButtons.innerHTML = `

                <button
                    class="audit-page-btn"
                    data-page-number="${currentPage - 1}"
                    ${currentPage === 1 ? 'disabled' : ''}
                >
                    Previous
                </button>

                ${pages}

                <button
                    class="audit-page-btn"
                    data-page-number="${currentPage + 1}"
                    ${currentPage === totalPages
                        ? 'disabled'
                        : ''
                    }
                >
                    Next
                </button>

            `;

            pageButtons.querySelectorAll(
                '[data-page-number]'
            ).forEach(button => {

                button.addEventListener('click', () => {

                    currentPage = Number(
                        button.dataset.pageNumber
                    );

                    renderTable();

                });

            });
        }

        function applyFilters() {

            const keyword =
                search.value.trim().toLowerCase();

            filteredLogs = logs.filter(log => {

                const searchable = [
                    getActor(log),
                    log.action,
                    log.module_name,
                    log.record_ref,
                    log.audit_id,
                    getSummary(log)
                ].join(' ').toLowerCase();

                return (

                    (!keyword ||
                        searchable.includes(keyword))

                    &&

                    (!moduleFilter.value ||
                        log.module_name === moduleFilter.value)

                    &&

                    (!actionFilter.value ||
                        log.action === actionFilter.value)

                    &&

                    (!dateFilter.value ||
                        String(log.created_at || '')
                            .slice(0, 10) === dateFilter.value)

                );

            }).sort((a, b) =>
                Number(b.audit_id) - Number(a.audit_id)
            );

            currentPage = 1;

            renderTable();
        }

        search.addEventListener(
            'input',
            applyFilters
        );

        moduleFilter.addEventListener(
            'change',
            applyFilters
        );

        actionFilter.addEventListener(
            'change',
            applyFilters
        );

        dateFilter.addEventListener(
            'change',
            applyFilters
        );

        document.getElementById(
            'auditReset'
        ).addEventListener('click', () => {

            search.value = '';
            moduleFilter.value = '';
            actionFilter.value = '';
            dateFilter.value = '';

            applyFilters();
        });

        applyFilters();

    } catch (error) {

        root.innerHTML = `

            <div class="card">

                <h2>Audit Trail</h2>

                <p style="color:#991b1b;">
                    ${escape(error.message)}
                </p>

            </div>

        `;
    }
};