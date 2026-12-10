window.requests = async function (targetRequestId = null) {

    try {

        const requestsList = await api('requests');

        const canReview =
            window.CURRENT_ROLE === 'Admin';

        const pageSize = 10;

        let currentPage = 1;


        /* =====================================
           SUMMARY COUNTS
        ===================================== */

        const pendingCount = requestsList.filter(
            r => r.status === 'Pending'
        ).length;

        const approvedCount = requestsList.filter(
            r => r.status === 'Approved'
        ).length;

        const rejectedCount = requestsList.filter(
            r => r.status === 'Rejected'
        ).length;


        /* =====================================
           DATE FORMAT
        ===================================== */

        function formatDate(value) {

            if (!value) return 'Not scheduled';

            const raw = String(value);

            const date = new Date(
                raw.replace(' ', 'T')
            );

            if (Number.isNaN(date.getTime())) {
                return raw;
            }

            const dateText = date.toLocaleDateString(
                'en-PH',
                {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                }
            );

            if (!/\d{2}:\d{2}/.test(raw)) {
                return dateText;
            }

            const timeText = date.toLocaleTimeString(
                'en-PH',
                {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                }
            );

            return `${dateText} · ${timeText}`;
        }


        /* =====================================
           PARSE PROPOSED DATA
        ===================================== */

        function parseChanges(request) {

            try {

                const result =
                    typeof request.proposed_data === 'string'
                        ? JSON.parse(request.proposed_data)
                        : request.proposed_data;

                return result &&
                    typeof result === 'object'
                    ? result
                    : {};

            } catch (error) {

                console.error(
                    'Invalid proposed request data',
                    error
                );

                return {};
            }
        }


        /* =====================================
           HELPER FUNCTIONS
        ===================================== */

        function isYes(value) {

            return value === true ||
                value === 1 ||
                value === '1';
        }


        function isNo(value) {

            return value === false ||
                value === 0 ||
                value === '0';
        }


        function hasField(data, key) {

            return Object.prototype.hasOwnProperty.call(
                data,
                key
            );
        }


        /* =====================================
           REQUEST TYPE
        ===================================== */

        function getRequestType(data) {

            switch (data.status) {

                case 'Resolved':
                    return 'Resolve Complaint';

                case 'Dismissed':
                    return 'Dismiss Complaint';

                case 'Scheduled for Hearing':
                    return 'Schedule Hearing';

                case 'Under Mediation':
                    return 'Schedule Mediation';

                case 'Under Review':
                case 'Pending':
                    return 'Change Status';
            }


            if (
                isNo(data.requires_hearing) ||
                (
                    hasField(data, 'hearing_date') &&
                    !data.hearing_date
                )
            ) {

                return 'Cancel Hearing';
            }


            if (
                isNo(data.requires_settlement) ||
                (
                    hasField(data, 'settlement_date') &&
                    !data.settlement_date
                )
            ) {

                return 'Cancel Mediation';
            }


            if (
                data.hearing_date ||
                isYes(data.requires_hearing)
            ) {

                return 'Hearing Schedule Update';
            }


            if (
                data.settlement_date ||
                isYes(data.requires_settlement)
            ) {

                return 'Mediation Schedule Update';
            }


            if (hasField(data, 'assigned_officer_id')) {

                return 'Officer Assignment';
            }


            if (data.resident) {

                return 'Complainant Information Update';
            }


            if (isNo(data.has_respondent)) {

                return 'Remove Respondent';
            }


            if (
                isYes(data.has_respondent) ||
                hasField(data, 'respondent_name') ||
                hasField(data, 'respondent_contact_no') ||
                hasField(data, 'respondent_address')
            ) {

                return 'Respondent Information Update';
            }


            return 'Complaint Information Update';
        }


        /* =====================================
           FORMAT INDIVIDUAL CHANGES
        ===================================== */

        function formatChange(key, value, request) {

            const labels = {

                title: 'Complaint Title',

                category_id: 'Category',

                description: 'Description',

                respondent_name: 'Respondent Name',

                respondent_contact_no: 'Respondent Contact',

                respondent_address: 'Respondent Address',

                status: 'Status',

                assigned_officer_id: 'Assigned Officer'
            };


            if (
                key === 'resident' &&
                value &&
                typeof value === 'object'
            ) {

                const residentLabels = {

                    full_name: 'Complainant Name',

                    contact_no: 'Contact Number',

                    address: 'Address'
                };


                return Object.entries(value)

                    .map(([field, fieldValue]) => {

                        const label =
                            residentLabels[field] || field;

                        const text =

                            fieldValue === null ||
                            fieldValue === ''

                                ? 'Cleared'

                                : fieldValue;


                        return `
                            <div style="
                                margin-bottom:8px;
                                overflow-wrap:anywhere;
                            ">

                                <b>${esc(label)}</b><br>

                                ${esc(text)}

                            </div>
                        `;
                    })

                    .join('');
            }


            let readableValue = value;


            if (key === 'assigned_officer_id') {

                readableValue =

                    value === null ||
                    value === '' ||
                    Number(value) === 0

                        ? 'Remove assigned officer'

                        : request.assigned_officer_name ||
                          `Officer ID: ${value}`;

            } else if (key === 'category_id') {

                readableValue =

                    value === null ||
                    value === '' ||
                    Number(value) === 0

                        ? 'Remove category'

                        : request.proposed_category_name ||
                          `Category ID: ${value}`;

            } else if (
                value === null ||
                value === undefined ||
                value === ''
            ) {

                readableValue = 'Cleared';
            }


            const label = labels[key] ||

                key.replaceAll('_', ' ')

                    .replace(/\b\w/g, letter =>
                        letter.toUpperCase()
                    );


            return `
                <div style="
                    margin-bottom:8px;
                    overflow-wrap:anywhere;
                ">

                    <b>${esc(label)}</b><br>

                    ${esc(readableValue)}

                </div>
            `;
        }


        /* =====================================
           REQUESTED CHANGES
        ===================================== */

        function getVisibleChanges(data, request) {

            const items = [];


            function add(label, value) {

                items.push(`
                    <div style="
                        margin-bottom:8px;
                        overflow-wrap:anywhere;
                    ">

                        <b>${esc(label)}</b><br>

                        ${esc(value)}

                    </div>
                `);
            }


            /* =================================
               STATUS CHANGE
            ================================= */

            if (hasField(data, 'status')) {

                add(
                    'Status',
                    data.status
                );
            }


            /* =================================
               HEARING CHANGES
            ================================= */

            if (isNo(data.requires_hearing)) {

                add(
                    'Hearing',
                    'Remove hearing schedule'
                );


                if (data.hearing_date) {

                    add(
                        'Proposed Hearing Date',
                        formatDate(data.hearing_date)
                    );
                }

            } else if (hasField(data, 'hearing_date')) {

                add(

                    'Hearing',

                    data.hearing_date

                        ? formatDate(data.hearing_date)

                        : 'Remove scheduled date'
                );


                if (
                    !data.hearing_date &&
                    isYes(data.requires_hearing)
                ) {

                    add(
                        'Hearing Requirement',
                        'Hearing required'
                    );
                }

            } else if (isYes(data.requires_hearing)) {

                add(
                    'Hearing',
                    'Hearing required'
                );
            }


            /* =================================
               MEDIATION CHANGES
            ================================= */

            if (isNo(data.requires_settlement)) {

                add(
                    'Mediation',
                    'Remove mediation schedule'
                );


                if (data.settlement_date) {

                    add(
                        'Proposed Mediation Date',
                        formatDate(data.settlement_date)
                    );
                }

            } else if (hasField(data, 'settlement_date')) {

                add(

                    'Mediation',

                    data.settlement_date

                        ? formatDate(data.settlement_date)

                        : 'Remove scheduled date'
                );


                if (
                    !data.settlement_date &&
                    isYes(data.requires_settlement)
                ) {

                    add(
                        'Mediation Requirement',
                        'Mediation required'
                    );
                }

            } else if (isYes(data.requires_settlement)) {

                add(
                    'Mediation',
                    'Mediation required'
                );
            }


            /* =================================
               RESPONDENT CHANGES
            ================================= */

            if (isNo(data.has_respondent)) {

                add(
                    'Respondent',
                    'Remove respondent information'
                );

            } else if (isYes(data.has_respondent)) {

                const hasDetails = [

                    'respondent_name',

                    'respondent_contact_no',

                    'respondent_address'

                ].some(key => hasField(data, key));


                if (!hasDetails) {

                    add(
                        'Respondent',
                        'Include respondent information'
                    );
                }
            }


            /* =================================
               FIELDS ALREADY HANDLED
            ================================= */

            const excludedFields = [

                'status',

                'requires_hearing',

                'hearing_date',

                'requires_settlement',

                'settlement_date',

                'has_respondent'
            ];


            /* =================================
               OTHER REQUESTED CHANGES
            ================================= */

            Object.entries(data).forEach(([key, value]) => {

                if (excludedFields.includes(key)) {

                    return;
                }


                // Avoid displaying individual empty
                // respondent fields when removing
                // the respondent.

                if (
                    isNo(data.has_respondent) &&
                    [
                        'respondent_name',

                        'respondent_contact_no',

                        'respondent_address'

                    ].includes(key) &&
                    (
                        value === null ||
                        value === ''
                    )
                ) {

                    return;
                }


                items.push(

                    formatChange(
                        key,
                        value,
                        request
                    )
                );
            });


            return items.join('') ||

                '<small>No proposed changes.</small>';
        }


        /* =====================================
           MAIN PAGE
        ===================================== */

        app.innerHTML = `

            <style>

                .approval-filter-bar {

                    display: grid;

                    grid-template-columns:
                        minmax(0, 1fr) 210px;

                    gap: 12px;

                    align-items: center;

                    margin: 20px 0 12px;
                }


                .approval-filter-bar input,
                .approval-filter-bar select {

                    width: 100%;

                    min-width: 0;

                    box-sizing: border-box;

                    padding: 11px;

                    border: 1px solid #d1d5db;

                    border-radius: 6px;
                }


                #approvalTableBody td {

                    vertical-align: top;

                    padding-top: 16px;

                    padding-bottom: 16px;
                }


                @media (max-width: 700px) {

                    .approval-filter-bar {

                        grid-template-columns: 1fr;
                    }
                }

            </style>


            <div class="card">

                <div class="toolbar">

                    <div>

                        <h2>Approval Requests</h2>

                        <p>
                            Review and manage requested
                            complaint changes.
                        </p>

                    </div>

                </div>


                <!-- SUMMARY CARDS -->

                <div style="
                    display:grid;
                    grid-template-columns:
                        repeat(auto-fit,minmax(140px,1fr));
                    gap:12px;
                    margin:18px 0;
                ">


                    <!-- TOTAL REQUESTS -->

                    <div style="
                        padding:16px;
                        border:1px solid #e5e7eb;
                        border-radius:8px;
                        background:#f8faf9;
                    ">

                        <small>Total Requests</small>

                        <h2 style="margin:8px 0 0;">

                            ${requestsList.length}

                        </h2>

                    </div>


                    <!-- PENDING -->

                    <div style="
                        padding:16px;
                        border:1px solid #f0dfb4;
                        border-radius:8px;
                        background:#fffaf0;
                    ">

                        <small>Pending</small>

                        <h2 style="
                            margin:8px 0 0;
                            color:#a16207;
                        ">

                            ${pendingCount}

                        </h2>

                    </div>


                    <!-- APPROVED -->

                    <div style="
                        padding:16px;
                        border:1px solid #d6e7da;
                        border-radius:8px;
                        background:#edf5ee;
                    ">

                        <small>Approved</small>

                        <h2 style="
                            margin:8px 0 0;
                            color:#205a39;
                        ">

                            ${approvedCount}

                        </h2>

                    </div>


                    <!-- REJECTED -->

                    <div style="
                        padding:16px;
                        border:1px solid #f0d7d7;
                        border-radius:8px;
                        background:#fff4f4;
                    ">

                        <small>Rejected</small>

                        <h2 style="
                            margin:8px 0 0;
                            color:#b42318;
                        ">

                            ${rejectedCount}

                        </h2>

                    </div>

                </div>


                <!-- SEARCH AND FILTER -->

                <div class="approval-filter-bar">

                    <input
                        type="search"
                        id="approvalSearch"
                        placeholder="Search tracking no., complaint or requester..."
                        aria-label="Search approval requests"
                    >


                    <select
                        id="approvalStatusFilter"
                        aria-label="Filter approval status"
                    >

                        <option value="All">

                            All Statuses

                        </option>


                        <option value="Pending">

                            Pending

                        </option>


                        <option value="Approved">

                            Approved

                        </option>


                        <option value="Rejected">

                            Rejected

                        </option>

                    </select>

                </div>


                <p id="approvalResultCount"
                   style="
                       color:#6b7280;
                       font-size:13px;
                   ">
                </p>


                <!-- APPROVAL REQUEST TABLE -->

                <div class="tablewrap">

                    <table>

                        <thead>

                            <tr>

                                <th>Complaint</th>

                                <th>Requester</th>

                                <th>Request Type</th>

                                <th>Requested Changes</th>

                                <th>Reason</th>

                                <th>Status / Action</th>

                            </tr>

                        </thead>


                        <tbody id="approvalTableBody">

                        </tbody>

                    </table>

                </div>


                <!-- PAGINATION -->

                <div style="
                    display:flex;
                    flex-wrap:wrap;
                    align-items:center;
                    justify-content:space-between;
                    gap:12px;
                    margin-top:20px;
                ">

                    <small id="approvalPageInfo"></small>


                    <div style="
                        display:flex;
                        gap:8px;
                    ">

                        <button
                            type="button"
                            class="btn small secondary"
                            id="approvalPrevious"
                        >

                            Previous

                        </button>


                        <button
                            type="button"
                            class="btn small secondary"
                            id="approvalNext"
                        >

                            Next

                        </button>

                    </div>

                </div>

            </div>
        `;


        /* =====================================
           TABLE ELEMENTS
        ===================================== */

        const searchInput =
            document.getElementById('approvalSearch');

        const statusFilter =
            document.getElementById('approvalStatusFilter');

        const tableBody =
            document.getElementById('approvalTableBody');

        const resultCount =
            document.getElementById('approvalResultCount');

        const pageInfo =
            document.getElementById('approvalPageInfo');

        const previousButton =
            document.getElementById('approvalPrevious');

        const nextButton =
            document.getElementById('approvalNext');


        /* =====================================
           RENDER REQUEST ROW
        ===================================== */

        function renderRow(request) {

            const data = parseChanges(request);

            const requestType = getRequestType(data);

            const changes = getVisibleChanges(
                data,
                request
            );


            /* STATUS COLORS */

            const statusColors = {

                Pending: ['#fff3d6', '#946200'],

                Approved: ['#e5f3e8', '#205a39'],

                Rejected: ['#fde8e8', '#b42318']
            };


            const colors = statusColors[request.status] ||

                ['#f3f4f6', '#374151'];


            const statusBadge = `

                <span style="
                    display:inline-block;
                    padding:5px 10px;
                    border-radius:5px;
                    font-size:12px;
                    font-weight:600;
                    background:${colors[0]};
                    color:${colors[1]};
                ">

                    ${esc(request.status)}

                </span>
            `;


            /* STATUS AND ACTION BUTTONS */

            const statusContent =

                request.status === 'Pending' && canReview

                    ? `

                        ${statusBadge}


                        <div style="
                            display:flex;
                            flex-wrap:wrap;
                            gap:6px;
                            margin-top:8px;
                        ">

                            <button
                                type="button"
                                class="btn small"
                                onclick="reviewRequest(
                                    ${Number(request.request_id)},
                                    true
                                )"
                            >

                                Approve

                            </button>


                            <button
                                type="button"
                                class="btn small secondary"
                                onclick="reviewRequest(
                                    ${Number(request.request_id)},
                                    false
                                )"
                            >

                                Reject

                            </button>

                        </div>
                    `

                    : `

                        ${statusBadge}

                        ${
                            request.admin_notes

                                ? `

                                    <div style="
                                        margin-top:8px;
                                        font-size:12px;
                                        overflow-wrap:anywhere;
                                    ">

                                        <b>Admin notes:</b><br>

                                        ${esc(request.admin_notes)}

                                    </div>
                                `

                                : ''
                        }
                    `;


            /* TABLE ROW */

            return `

                <tr>


                    <!-- COMPLAINT -->

                    <td>

                        <b>

                            ${esc(request.tracking_code)}

                        </b>

                        <br>

                        <small>

                            ${esc(request.title)}

                        </small>

                    </td>


                    <!-- REQUESTER -->

                    <td>

                        ${esc(request.requester)}

                        <br>

                        <small style="color:#6b7280;">

                            ${esc(formatDate(
                                request.requested_at
                            ))}

                        </small>

                    </td>


                    <!-- REQUEST TYPE -->

                    <td>

                        <b>${esc(requestType)}</b>

                        <br>

                        <small style="color:#6b7280;">

                            Request #${esc(request.request_id)}

                        </small>

                    </td>


                    <!-- REQUESTED CHANGES -->

                    <td>

                        ${changes}

                    </td>


                    <!-- REASON -->

                    <td style="overflow-wrap:anywhere;">

                        ${esc(request.reason || '—')}

                    </td>


                    <!-- STATUS / ACTION -->

                    <td>

                        ${statusContent}

                    </td>


                </tr>
            `;
        }


        /* =====================================
           FILTER AND PAGINATION
        ===================================== */

        function renderTable() {

            const keyword = searchInput.value

                .trim()

                .toLowerCase();


            const selectedStatus = statusFilter.value;


            const filtered = requestsList.filter(request => {
                if (
    targetRequestId !== null &&
    String(request.request_id) !== String(targetRequestId)
) {
    return false;
}

                const matchesStatus =

                    selectedStatus === 'All' ||

                    request.status === selectedStatus;


                const data = parseChanges(request);


                const searchableText = [

                    request.tracking_code,

                    request.title,

                    request.requester,

                    request.reason,

                    request.request_id,

                    request.status,

                    data.status,

                    getRequestType(data)

                ]

                    .join(' ')

                    .toLowerCase();


                return matchesStatus &&

                    searchableText.includes(keyword);
            });


            /* PENDING REQUESTS FIRST */

            filtered.sort((a, b) => {

                const priorityA =
                    a.status === 'Pending' ? 0 : 1;

                const priorityB =
                    b.status === 'Pending' ? 0 : 1;


                if (priorityA !== priorityB) {

                    return priorityA - priorityB;
                }


                return String(b.requested_at)

                    .localeCompare(String(a.requested_at))

                    || Number(b.request_id) -
                       Number(a.request_id);
            });


            /* PAGINATION */

            const totalPages = Math.max(

                1,

                Math.ceil(filtered.length / pageSize)
            );


            currentPage = Math.min(

                Math.max(currentPage, 1),

                totalPages
            );


            const start = (currentPage - 1) * pageSize;

            const end = start + pageSize;

            const pageRecords = filtered.slice(start, end);


            /* DISPLAY TABLE RECORDS */

            tableBody.innerHTML = pageRecords

                .map(renderRow)

                .join('')

                || `

                    <tr>

                        <td colspan="6"
                            class="empty-state"
                            style="text-align:center;">

                            No matching approval requests.

                        </td>

                    </tr>
                `;


            /* DISPLAY RESULT COUNT */

            resultCount.textContent = filtered.length

                ? `Showing ${start + 1}–${Math.min(
                    end,
                    filtered.length
                )} of ${filtered.length} requests`

                : '0 matching requests';


            /* DISPLAY PAGE INFORMATION */

            pageInfo.textContent =

                `Page ${currentPage} of ${totalPages}`;


            previousButton.disabled = currentPage <= 1;

            nextButton.disabled = currentPage >= totalPages;


            previousButton.style.opacity =

                previousButton.disabled ? '0.5' : '1';


            nextButton.style.opacity =

                nextButton.disabled ? '0.5' : '1';
        }


        /* =====================================
           EVENT LISTENERS
        ===================================== */

        searchInput.addEventListener('input', () => {
            targetRequestId = null;

            currentPage = 1;

            renderTable();
        });


        statusFilter.addEventListener('change', () => {
            targetRequestId = null;

            currentPage = 1;

            renderTable();
        });


        previousButton.addEventListener('click', () => {

            currentPage--;

            renderTable();
        });


       nextButton.addEventListener('click', () => {

    currentPage++;

    renderTable();

});

if (targetRequestId !== null) {

    const selectedRequest = requestsList.find(
        request =>
            String(request.request_id) ===
            String(targetRequestId)
    );

    if (selectedRequest) {

        searchInput.value = String(targetRequestId);

        statusFilter.value = 'All';

    } else {

        alert(
            'This request is unavailable or you do not have permission to view it.'
        );

        targetRequestId = null;
    }
}

renderTable();


    } catch (error) {

        console.error(error);

        app.innerHTML = `

            <div class="card">

                <h2>Approval Requests</h2>

                <div class="error">

                    Unable to load approval requests:

                    ${esc(error.message)}

                </div>

            </div>
        `;
    }
};


/* =============================================
   APPROVE OR REJECT REQUEST
============================================= */

window.reviewRequest = async function (
    requestId,
    approve
) {

    if (window.CURRENT_ROLE !== 'Admin') {

        alert(
            'Access denied. Only Administrators can review requests.'
        );

        return;
    }


    const message = approve

        ? 'Approval notes (optional):'

        : 'Reason for rejection (optional):';


    const adminNotes = prompt(message);


    // Cancelling the prompt must not
    // submit an approval or rejection.

    if (adminNotes === null) {

        return;
    }


    try {

        await api(

            'review_request',

            {
                method: 'POST',

                headers: {

                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({

                    request_id: requestId,

                    approve: approve,

                    admin_notes: adminNotes.trim()
                })
            }
        );


        alert(

            approve

                ? 'Request approved successfully. The requested changes have been applied.'

                : 'Request rejected.'
        );


       await window.requests();

} catch (error) {

        console.error(error);

        alert(

            'Unable to process request: ' +

            error.message
        );
    }
};