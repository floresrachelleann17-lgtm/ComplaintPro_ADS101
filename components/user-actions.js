/* =========================================================
   USER MANAGEMENT
========================================================= */

window.users = async function () {

    const [us, roles] = await Promise.all([
        api('users'),
        api('roles')
    ]);

    window.ROLES = roles;

    const pageSize = 10;
    let currentPage = 1;

    app.innerHTML = `

        <style>

            .um-page {
                padding: 24px;
                border-radius: 12px;
            }

            .um-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                margin-bottom: 24px;
            }

            .um-header h2 {
                margin: 0 0 6px;
                font-size: 25px;
                color: #1f3028;
            }

            .um-header p {
                margin: 0;
                font-size: 13px;
                color: #64748b;
            }

            .um-filters {
                display: flex;
                align-items: center;
                gap: 12px;
                flex-wrap: wrap;
                padding: 18px 0;
                border-top: 1px solid #e5e7eb;
            }

            .um-search {
                position: relative;
                flex: 1;
                min-width: 200px;
            }

            .um-search svg {
                position: absolute;
                left: 13px;
                top: 50%;
                transform: translateY(-50%);
                color: #94a3b8;
                pointer-events: none;
            }

            .um-filters input,
            .um-filters select {
                height: 42px;
                border: 1px solid #dce3df;
                border-radius: 7px;
                background: #fff;
                font-size: 13px;
                color: #334155;
                margin: 0;
                box-sizing: border-box;
            }

            .um-search input {
                width: 100%;
                padding: 10px 14px 10px 39px;
            }

            .um-filters select {
                width: auto;
                min-width: 145px;
                padding: 8px 12px;
            }

            .um-filters input:focus,
            .um-filters select:focus {
                outline: none;
                border-color: #205a39;
                box-shadow: 0 0 0 3px #205a3910;
            }

            .um-table-wrapper {
                overflow-x: auto;
                border: 1px solid #e5e7eb;
                border-radius: 9px;
            }

            .um-table {
                width: 100%;
                min-width: 800px;
                border-collapse: collapse;
                margin: 0;
            }

            .um-table th {
                background: #f4f7f5;
                color: #475569;
                font-size: 12px;
                font-weight: 600;
                padding: 15px 18px;
                text-align: left;
                white-space: nowrap;
            }

            .um-table td {
                padding: 17px 18px;
                border-bottom: 1px solid #edf0ee;
                vertical-align: middle;
                font-size: 13px;
                color: #334155;
            }

            .um-table tr:last-child td {
                border-bottom: none;
            }

            .um-table tbody tr:hover {
                background: #fafcfb;
            }

            .um-user {
                display: flex;
                align-items: center;
                gap: 12px;
            }

            .um-avatar {
                width: 40px;
                height: 40px;
                min-width: 40px;
                border-radius: 50%;
                background: #e7f0e9;
                color: #205a39;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 13px;
                font-weight: 700;
            }

            .um-name {
                font-size: 14px;
                font-weight: 600;
                color: #24352b;
                margin-bottom: 4px;
            }

            .um-username {
                font-size: 12px;
                color: #94a3b8;
            }

            .um-role {
                font-size: 12px;
                font-weight: 500;
                white-space: nowrap;
            }

            .um-contact {
                color: #64748b;
                white-space: nowrap;
            }

            .um-status {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                font-size: 12px;
                font-weight: 600;
                white-space: nowrap;
            }

            .um-status-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: currentColor;
            }

            .um-active {
                color: #15803d;
            }

            .um-inactive {
                color: #b91c1c;
            }

            .um-actions {
                display: flex;
                align-items: center;
                gap: 7px;
                flex-wrap: wrap;
            }

            .um-action {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                padding: 8px 11px;
                border-radius: 6px;
                background: white;
                border: 1px solid #d1d5db;
                color: #475569;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                white-space: nowrap;
                transition: all .15s ease;
            }

            .um-action:hover {
                background: #f1f5f3;
                border-color: #94a3b8;
            }

            .um-reactivate {
                color: #205a39;
                border-color: #a7c5b1;
            }

            .um-reactivate:hover {
                background: #eaf4ed;
                border-color: #205a39;
            }

            .um-delete {
                color: #b91c1c;
                border-color: #fecaca;
            }

            .um-delete:hover {
                background: #fef2f2;
                border-color: #b91c1c;
            }

            .um-protected {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                color: #94a3b8;
            }

            .um-footer {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 7px;
                margin-top: 20px;
            }

            .um-page-button {
                min-width: 34px;
                height: 34px;
                padding: 6px 10px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid #e2e8f0;
                border-radius: 6px;
                background: white;
                color: #475569;
                font-size: 13px;
                cursor: pointer;
            }

            .um-page-button.selected {
                background: #205a39;
                color: white;
                border-color: #205a39;
            }

            .um-page-button:disabled {
                opacity: .4;
                cursor: not-allowed;
            }

            .um-empty {
                text-align: center;
                padding: 45px 20px !important;
                color: #94a3b8 !important;
            }

            @media (max-width: 700px) {

                .um-page {
                    padding: 16px;
                }

                .um-header {
                    align-items: flex-start;
                    flex-wrap: wrap;
                }

                .um-filters {
                    gap: 8px;
                }

                .um-search {
                    flex-basis: 100%;
                }

                .um-filters select {
                    flex: 1;
                    min-width: 120px;
                }
            }

        </style>


        <div class="card um-page">

            <div class="um-header">

                <div>

                    <h2>User Management</h2>

                    <p>
                        Manage staff accounts, roles and system access.
                    </p>

                </div>

                <button
                    class="btn"
                    onclick="newUser()"
                    style="white-space:nowrap;"
                >
                    + Add User
                </button>

            </div>


            <div class="um-filters">

                <div class="um-search">

                    <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                    >
                        <circle cx="11" cy="11" r="8"/>
                        <path d="m21 21-4.35-4.35"/>
                    </svg>

                    <input
                        id="umSearch"
                        type="search"
                        placeholder="Search name, username or contact..."
                        autocomplete="off"
                    >

                </div>


                <select id="umRole">

                    <option value="All">
                        All Roles
                    </option>

                    ${roles.map(r => `

                        <option value="${esc(r.role_name)}">

                            ${esc(r.role_name)}

                        </option>

                    `).join('')}

                </select>


                <select id="umStatus">

                    <option value="All">
                        All Status
                    </option>

                    <option value="Active">
                        Active
                    </option>

                    <option value="Deactivated">
                        Deactivated
                    </option>

                </select>

            </div>


            <div class="um-table-wrapper">

                <table class="um-table">

                    <thead>

                        <tr>
                            <th>User Information</th>
                            <th>Role</th>
                            <th>Contact</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>

                    </thead>

                    <tbody id="umTableBody"></tbody>

                </table>

            </div>


            <div
                class="um-footer"
                id="umPagination"
            ></div>

        </div>

    `;


    const searchInput = document.getElementById('umSearch');

    const roleFilter = document.getElementById('umRole');

    const statusFilter = document.getElementById('umStatus');

    const tableBody = document.getElementById('umTableBody');

    const pagination = document.getElementById('umPagination');


    /* =====================================================
       CURRENT ACCOUNT
    ===================================================== */

    let currentUsername = '';

    try {

        const profile = await api('profile');

        currentUsername = profile.user?.username || '';

    } catch (error) {

        console.warn(
            'Unable to identify current account:',
            error
        );

    }


    /* =====================================================
       ICONS
    ===================================================== */

    const icons = {

        deactivate: `
            <svg width="14" height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round">

                <path d="M16 21v-2a4 4 0 0 0-4-4H6
                         a4 4 0 0 0-4 4v2"/>

                <circle cx="9" cy="7" r="4"/>

                <path d="m17 9 5 5m0-5-5 5"/>

            </svg>
        `,

        reactivate: `
            <svg width="14" height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round">

                <path d="M16 21v-2a4 4 0 0 0-4-4H6
                         a4 4 0 0 0-4 4v2"/>

                <circle cx="9" cy="7" r="4"/>

                <path d="m16 11 2 2 4-4"/>

            </svg>
        `,

        delete: `
            <svg width="14" height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round">

                <path d="M3 6h18"/>

                <path d="M19 6v14H5V6"/>

                <path d="M9 6V3h6v3"/>

                <path d="M10 10v6m4-6v6"/>

            </svg>
        `,

        protected: `
            <svg width="15" height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round">

                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6
                         c0 7 8 11 8 11z"/>

                <path d="m9 12 2 2 4-4"/>

            </svg>
        `

    };


    /* =====================================================
       GENERATE INITIALS
    ===================================================== */

    function getInitials(name) {

        return String(name || 'User')

            .trim()

            .split(/\s+/)

            .slice(0, 2)

            .map(part => part.charAt(0))

            .join('')

            .toUpperCase();

    }


    /* =====================================================
       RENDER ACTION BUTTONS
    ===================================================== */

    function renderActions(u) {

        const id = Number(u.user_id);

        const name = esc(u.full_name);

        const active = Number(u.is_active) === 1;


        if (
            currentUsername &&
            u.username === currentUsername
        ) {

            return `

                <span class="um-protected">

                    ${icons.protected}

                    Protected

                </span>

            `;

        }


        if (active) {

            return `

                <button
                    class="um-action"
                    data-user-id="${id}"
                    data-user-name="${name}"
                    onclick="toggleUserStatus(
                        Number(this.dataset.userId),
                        0,
                        this.dataset.userName
                    )"
                >

                    ${icons.deactivate}

                    Deactivate

                </button>

            `;

        }


        return `

            <button
                class="um-action um-reactivate"
                data-user-id="${id}"
                data-user-name="${name}"
                onclick="toggleUserStatus(
                    Number(this.dataset.userId),
                    1,
                    this.dataset.userName
                )"
            >

                ${icons.reactivate}

                Reactivate

            </button>


            <button
                class="um-action um-delete"
                data-user-id="${id}"
                data-user-name="${name}"
                onclick="deleteUser(
                    Number(this.dataset.userId),
                    this.dataset.userName
                )"
            >

                ${icons.delete}

                Delete

            </button>

        `;

    }


    /* =====================================================
       FILTER AND RENDER USERS
    ===================================================== */

    function renderTable() {

        const search = searchInput.value
            .trim()
            .toLowerCase();

        const selectedRole = roleFilter.value;

        const selectedStatus = statusFilter.value;


        const filtered = us.filter(u => {

            const active = Number(u.is_active) === 1;

            const status = active
                ? 'Active'
                : 'Deactivated';


            const searchableText = [

                u.full_name,

                u.username,

                u.contact_no,

                u.role_name,

                status

            ].join(' ').toLowerCase();


            const matchesSearch =
                searchableText.includes(search);


            const matchesRole =
                selectedRole === 'All' ||
                u.role_name === selectedRole;


            const matchesStatus =
                selectedStatus === 'All' ||
                status === selectedStatus;


            return (
                matchesSearch &&
                matchesRole &&
                matchesStatus
            );

        });


        const totalPages = Math.max(

            1,

            Math.ceil(filtered.length / pageSize)

        );


        currentPage = Math.min(

            currentPage,

            totalPages

        );


        const start = (currentPage - 1) * pageSize;

        const pageRecords = filtered.slice(

            start,

            start + pageSize

        );


        if (!pageRecords.length) {

            tableBody.innerHTML = `

                <tr>

                    <td colspan="5" class="um-empty">

                        <strong>No users found</strong>

                        <p style="
                            margin:8px 0 0;
                            font-size:12px;
                        ">

                            Try changing your search or filters.

                        </p>

                    </td>

                </tr>

            `;

        } else {

            tableBody.innerHTML = pageRecords.map(u => {

                const active = Number(u.is_active) === 1;

                return `

                    <tr>

                        <td>

                            <div class="um-user">

                                <div class="um-avatar">

                                    ${esc(getInitials(u.full_name))}

                                </div>

                                <div>

                                    <div class="um-name">

                                        ${esc(u.full_name)}

                                    </div>

                                    <div class="um-username">

                                        @${esc(u.username)}

                                    </div>

                                </div>

                            </div>

                        </td>


                        <td>

                            <span class="um-role">

                                ${esc(u.role_name)}

                            </span>

                        </td>


                        <td>

                            <span class="um-contact">

                                ${esc(u.contact_no || '—')}

                            </span>

                        </td>


                        <td>

                            <span class="
                                um-status
                                ${active
                                    ? 'um-active'
                                    : 'um-inactive'}
                            ">

                                <span class="um-status-dot"></span>

                                ${active
                                    ? 'Active'
                                    : 'Deactivated'}

                            </span>

                        </td>


                        <td>

                            <div class="um-actions">

                                ${renderActions(u)}

                            </div>

                        </td>

                    </tr>

                `;

            }).join('');

        }


        renderPagination(totalPages);

    }


    /* =====================================================
       PAGINATION
    ===================================================== */

    function renderPagination(totalPages) {

        let pages = '';


        for (let i = 1; i <= totalPages; i++) {

            pages += `

                <button
                    type="button"
                    class="um-page-button
                        ${currentPage === i ? 'selected' : ''}"
                    data-page="${i}"
                >

                    ${i}

                </button>

            `;

        }


        pagination.innerHTML = `

            <button
                type="button"
                class="um-page-button"
                id="umPrevious"
                ${currentPage === 1 ? 'disabled' : ''}
                aria-label="Previous page"
            >

                ‹

            </button>


            ${pages}


            <button
                type="button"
                class="um-page-button"
                id="umNext"
                ${currentPage === totalPages ? 'disabled' : ''}
                aria-label="Next page"
            >

                ›

            </button>

        `;


        pagination.querySelector('#umPrevious').onclick = () => {

            if (currentPage > 1) {

                currentPage--;

                renderTable();

            }

        };


        pagination.querySelector('#umNext').onclick = () => {

            if (currentPage < totalPages) {

                currentPage++;

                renderTable();

            }

        };


        pagination.querySelectorAll('[data-page]')

            .forEach(btn => {

                btn.onclick = () => {

                    currentPage = Number(btn.dataset.page);

                    renderTable();

                };

            });

    }


    /* =====================================================
       FILTER EVENTS
    ===================================================== */

    searchInput.addEventListener('input', () => {

        currentPage = 1;

        renderTable();

    });


    roleFilter.addEventListener('change', () => {

        currentPage = 1;

        renderTable();

    });


    statusFilter.addEventListener('change', () => {

        currentPage = 1;

        renderTable();

    });


    renderTable();

};


/* =========================================================
   ADD USER
========================================================= */

window.newUser = function () {

    const m = modal(`

        <div class="mh">

            <h2>Add User</h2>

            <button
                type="button"
                data-close-modal
            >
                ×
            </button>

        </div>

        <form id="uf">

            <label>

                Full Name

                <input
                    name="full_name"
                    required
                >

            </label>

            <label>

                Username

                <input
                    name="username"
                    required
                >

            </label>

            <label>

                Role

                <select name="role_id">

                    ${window.ROLES.map(r => `

                        <option value="${Number(r.role_id)}">

                            ${esc(r.role_name)}

                        </option>

                    `).join('')}

                </select>

            </label>

            <label>

                Password

                <div class="pw">

                    <input
                        id="newpw"
                        type="password"
                        name="password"
                        required
                    >

                    <button
                        type="button"
                        onclick="
                            const pw = document.getElementById('newpw');
                            pw.type = pw.type === 'password'
                                ? 'text'
                                : 'password';
                            this.textContent = pw.type === 'password'
                                ? 'Show'
                                : 'Hide';
                        "
                    >
                        Show
                    </button>

                </div>

            </label>

            <label>

                Email

                <input name="email">

            </label>

           <label>
    Contact Number
    <input
        type="tel"
        name="contact_no"
        inputmode="numeric"
        minlength="11"
        maxlength="11"
        pattern="[0-9]{11}"
        placeholder="09XXXXXXXXX"
        title="Contact number must contain exactly 11 digits."
        oninput="this.value=this.value.replace(/[^0-9]/g,'').slice(0,11)"
        required
    >
    <small style="color:#64748b;font-size:12px;">
        Enter a valid 11-digit contact number.
    </small>
</label>

            <label>
    Address
    <input
        type="text"
        name="address"
        placeholder="Enter complete address"
        required
    >
</label>

            <p>

                ${button('Create User', '')}

            </p>

        </form>

    `);

    m.querySelector('#uf').onsubmit = async e => {

        e.preventDefault();

        try {

            await api('create_user', {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(
                    Object.fromEntries(
                        new FormData(e.target)
                    )
                )

            });

            closeModal();

            await window.users();

        } catch (error) {

            console.error(
                'Unable to create user:',
                error
            );

            alert(
                error.message ||
                'Unable to create user.'
            );

        }

    };

};


/* =========================================================
   DEACTIVATE / REACTIVATE USER
========================================================= */

window.toggleUserStatus = async function (
    userId,
    activate,
    fullName
) {

    const action = activate
        ? 'reactivate_user'
        : 'deactivate_user';


    async function submitStatus(reassignments = {}) {

        const result = await api(action, {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({

                user_id: userId,

                reassignments: reassignments

            })

        });

        closeModal();

        alert(result.message);

        await window.users();

    }


    try {

        /* =================================================
           REACTIVATE USER
        ================================================= */

        if (activate) {

            if (!confirm(
                `Reactivate the account "${fullName}"?`
            )) return;

            await submitStatus();

            return;

        }


        /* =================================================
           CHECK DEACTIVATION REQUIREMENTS
        ================================================= */

        const requirements = await api(
            'deactivation_requirements&id=' + Number(userId)
        );

        const complaints = requirements.complaints || [];

        const officers = requirements.officers || [];


        /* =================================================
           NO ONGOING COMPLAINTS
        ================================================= */

        if (!complaints.length) {

            if (!confirm(
                `Deactivate the account "${fullName}"?`
            )) return;

            await submitStatus();

            return;

        }


        /* =================================================
           NO AVAILABLE REPLACEMENT OFFICERS
        ================================================= */

        if (!officers.length) {

            alert(
                'No active replacement officers are available.'
            );

            return;

        }


        /* =================================================
           REASSIGNMENT MODAL
        ================================================= */

        const m = modal(`

            <div class="mh">

                <h2>Reassign Complaints</h2>

                <button
                    type="button"
                    data-close-modal
                >
                    ×
                </button>

            </div>

            <form
                id="reassignmentForm"
                class="complaint-edit"
            >

                <div style="
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    background:#f0f6f1;
                    border:1px solid #dce7df;
                    border-radius:10px;
                    padding:16px;
                    margin-bottom:14px;
                ">

                    <div>

                        <small style="color:#64748b;">
                            Officer to deactivate
                        </small>

                        <h3 style="
                            margin:5px 0;
                            color:#205a39;
                        ">
                            ${esc(fullName)}
                        </h3>

                        <small>Currently active</small>

                    </div>

                    <div style="text-align:right;">

                        <strong style="
                            font-size:28px;
                            color:#205a39;
                        ">
                            ${complaints.length}
                        </strong>

                        <div style="font-size:12px;">
                            Ongoing complaints
                        </div>

                    </div>

                </div>


                <p style="
                    color:#64748b;
                    font-size:13px;
                    line-height:1.6;
                    margin:0 0 16px;
                ">

                    Assign each complaint to another active
                    officer before deactivating this account.

                </p>


                <div style="
                    max-height:45vh;
                    overflow-y:auto;
                    display:grid;
                    gap:10px;
                    padding:2px;
                ">

                    ${complaints.map(c => `

                        <div style="
                            display:grid;
                            grid-template-columns:
                                repeat(auto-fit, minmax(200px, 1fr));
                            align-items:center;
                            gap:16px;
                            padding:14px;
                            border:1px solid #dce3df;
                            border-radius:8px;
                        ">

                            <div>

                                <small style="
                                    color:#205a39;
                                    font-weight:600;
                                ">
                                    ${esc(c.tracking_code)}
                                </small>

                                <div style="
                                    font-weight:600;
                                    margin:5px 0;
                                ">
                                    ${esc(c.title)}
                                </div>

                                <small style="color:#64748b;">
                                    ${esc(c.status)}
                                </small>

                            </div>

                            <label style="margin:0;">

                                New Assigned Officer

                                <select
                                    name="${Number(c.complaint_id)}"
                                    required
                                >

                                    <option value="">
                                        Select officer
                                    </option>

                                    ${officers.map(o => `

                                        <option
                                            value="${Number(o.user_id)}"
                                        >
                                            ${esc(o.full_name)}
                                        </option>

                                    `).join('')}

                                </select>

                            </label>

                        </div>

                    `).join('')}

                </div>


                <div style="
                    background:#f8fafc;
                    border-radius:6px;
                    padding:12px;
                    margin-top:14px;
                    color:#64748b;
                    font-size:12px;
                    line-height:1.6;
                ">

                    Previous assignment history and resolved
                    complaints will be preserved.
                    Only ongoing complaints will be reassigned.

                </div>


                <div class="edit-footer">

                    <button
                        type="button"
                        class="btn"
                        data-close-modal
                        style="
                            background:white;
                            color:#475569;
                            border:1px solid #cbd5e1;
                        "
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        class="btn"
                        style="
                            background:#b91c1c;
                            color:white;
                        "
                    >
                        Reassign & Deactivate
                    </button>

                </div>

            </form>

        `);


        const form = m.querySelector(
            '#reassignmentForm'
        );


        form.onsubmit = async function (e) {

            e.preventDefault();

            if (!confirm(
                'Confirm reassignment and account deactivation?'
            )) return;


            const submitButton = form.querySelector(
                'button[type="submit"]'
            );

            submitButton.disabled = true;

            submitButton.textContent = 'Processing...';


            try {

                const reassignments = Object.fromEntries(
                    new FormData(form)
                );

                await submitStatus(reassignments);

            } catch (error) {

                alert(
                    error.message ||
                    'Unable to reassign complaints.'
                );

                submitButton.disabled = false;

                submitButton.textContent =
                    'Reassign & Deactivate';

            }

        };


    } catch (error) {

        alert(
            error.message ||
            'Unable to update account status.'
        );

    }

};


/* =========================================================
   SAFE USER DELETION
========================================================= */

window.deleteUser = function (userId, fullName) {

    const m = modal(`

        <div class="mh">

            <h2>Delete User Account</h2>

            <button
                type="button"
                data-close-modal
            >
                ×
            </button>

        </div>


        <form
            id="deleteUserForm"
            class="complaint-edit"
        >

            <div style="
                background:#fef2f2;
                border:1px solid #fecaca;
                border-radius:8px;
                padding:16px;
                margin-bottom:16px;
            ">

                <small style="color:#991b1b;">
                    Account to delete
                </small>

                <h3 style="
                    margin:6px 0;
                    color:#991b1b;
                ">
                    ${esc(fullName)}
                </h3>

                <small style="color:#64748b;">
                    Deactivated account
                </small>

            </div>


            <p style="line-height:1.6;">

                Are you sure you want to delete this
                user account?

            </p>


            <div style="
                background:#f8fafc;
                border:1px solid #e2e8f0;
                border-radius:8px;
                padding:14px;
                font-size:13px;
                line-height:1.7;
                color:#475569;
            ">

                <strong>Important Information</strong>

                <ul style="
                    padding-left:20px;
                    margin-bottom:0;
                ">

                    <li>
                        The account will no longer be accessible.
                    </li>

                    <li>
                        Existing complaint history and records
                        will be preserved.
                    </li>

                    <li>
                        Accounts without associated records
                        will be permanently deleted.
                    </li>

                    <li>
                        This action cannot be undone through
                        User Management.
                    </li>

                </ul>

            </div>


            <div class="edit-footer">

                <button
                    type="button"
                    class="btn"
                    data-close-modal
                    style="
                        background:white;
                        color:#475569;
                        border:1px solid #cbd5e1;
                    "
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    class="btn"
                    style="
                        background:#b91c1c;
                        color:white;
                    "
                >
                    Delete Account
                </button>

            </div>

        </form>

    `);


    const form = m.querySelector(
        '#deleteUserForm'
    );


    form.onsubmit = async function (e) {

        e.preventDefault();


        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;

        submitButton.textContent = 'Deleting...';


        let result;


        try {

            result = await api('delete_user', {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({

                    user_id: userId

                })

            });

        } catch (error) {

            alert(
                error.message ||
                'Unable to delete user account.'
            );

            submitButton.disabled = false;

            submitButton.textContent = 'Delete Account';

            return;

        }


        closeModal();

        alert(result.message);


        try {

            await window.users();

        } catch (error) {

            alert(
                'Account deleted. Refresh User Management to update the list.'
            );

        }

    };

};