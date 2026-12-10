const app = document.querySelector('#app');
const title = document.querySelector('#title');
const modalRoot = document.querySelector('#modal');

const active = [
    'All Active',
    'Pending',
    'Under Review',
    'Scheduled for Hearing',
    'Under Mediation'
];

const history = [
    'Resolved',
    'Dismissed'
];

const esc = s =>
    String(s ?? '').replace(/[&<>"]/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;'
    }[c]));
window.esc = esc;

/* =========================================================
   API
========================================================= */

async function api(a, o = {}) {

    let r = await fetch(
        'api.php?action=' + a,
        o
    );

    let x = await r.json();

    if (!r.ok || x.error) {
        throw Error(
            x.error || 'Request failed'
        );
    }

    return x;
}
window.app = app;
window.api = api;


/* =========================================================
   MODAL SYSTEM
========================================================= */

function modal(html) {

    modalRoot.innerHTML = `
        <div class="shade" data-modal-overlay>
            <div
                class="modal"
                role="dialog"
                aria-modal="true"
            >
                ${html}
            </div>
        </div>
    `;

    return modalRoot.querySelector('.modal');
}


function closeModal() {

    modalRoot.innerHTML = '';

}


function button(label, fn, cls = 'btn') {

    return `
        <button
            class="${cls}"
            onclick="${fn}"
        >
            ${label}
        </button>
    `;

}

/* =========================================================
   CHANGE DETECTION
   ONLY SEND FIELDS THAT ACTUALLY CHANGED
========================================================= */

function normalizeValue(value) {

    if (
        value === null ||
        value === undefined
    ) {
        return '';
    }

    /*
    Boolean values
    */

    if (
        typeof value === 'boolean'
    ) {
        return value ? '1' : '0';
    }

    /*
    Date values
    Convert both MySQL and datetime-local values
    into the same format.
    */

    let result = String(value)
        .trim()
        .replace('T', ' ');

    /*
    Remove seconds if they exist.
    */

    result = result.replace(
        /:\d{2}$/,
        ''
    );

    return result;

}


function valuesDifferent(
    originalValue,
    updatedValue
) {

    return (
        normalizeValue(originalValue) !==
        normalizeValue(updatedValue)
    );

}


function getChangedData(
    original,
    updated
) {

    const changes = {};


    /*
    ---------------------------------------------------------
    NORMAL COMPLAINT FIELDS
    ---------------------------------------------------------
    */

    const fields = [

        'title',

        'category_id',

        'status',

        'assigned_officer_id',

        'description',

        'has_respondent',

        'respondent_name',

        'respondent_contact_no',

        'respondent_address',

        'requires_hearing',

        'hearing_date',

        'requires_settlement',

        'settlement_date'

    ];


    fields.forEach(
        field => {

            const originalValue =
                original[field];

            const updatedValue =
                updated[field];


            /*
            Boolean fields must be compared as booleans.
            */

            if (

                field === 'has_respondent' ||

                field === 'requires_hearing' ||

                field === 'requires_settlement'

            ) {

                if (

                    Boolean(
                        originalValue
                    ) !==

                    Boolean(
                        updatedValue
                    )

                ) {

                    changes[field] =
                        updatedValue;

                }

                return;

            }


            /*
            Normal field comparison.
            */

            if (

                valuesDifferent(
                    originalValue,
                    updatedValue
                )

            ) {

                changes[field] =
                    updatedValue;

            }

        }
    );


    /*
    ---------------------------------------------------------
    RESIDENT / COMPLAINANT
    ---------------------------------------------------------
    */

    const residentChanges = {};


    const originalResident =
        original.resident || {};


    const updatedResident =
        updated.resident || {};


    const residentFields = [

        'full_name',

        'contact_no',

        'address'

    ];


    residentFields.forEach(
        field => {

            if (

                valuesDifferent(

                    originalResident[field],

                    updatedResident[field]

                )

            ) {

                residentChanges[field] =
                    updatedResident[field];

            }

        }
    );


    /*
    Only add resident if at least one resident field changed.
    */

    if (

        Object.keys(
            residentChanges
        ).length > 0

    ) {

        changes.resident =
            residentChanges;

    }


    return changes;

}



/* =========================================================
   COMPLAINTS
========================================================= */

async function complaints(filter = 'All Active') {
    return window.renderComplaints(filter);
}



/* NOTIFICATION COUNTER */

async function refreshNotificationCount() {

    try {

        const result = await api('notification_count');

        const count = Number(result.unread_count) || 0;

        const bell = document.getElementById('bell');

        if (!bell) return;

        bell.style.position = 'relative';

        let badge = document.getElementById(
            'notificationCountBadge'
        );

        if (!badge) {

            badge = document.createElement('span');

            badge.id = 'notificationCountBadge';

            badge.style.cssText = `
                position:absolute;
                top:-5px;
                right:-5px;
                min-width:18px;
                height:18px;
                padding:0 4px;
                display:flex;
                align-items:center;
                justify-content:center;
                background:#dc2626;
                color:white;
                border:2px solid white;
                border-radius:20px;
                font-size:10px;
                font-weight:700;
                box-sizing:content-box;
                pointer-events:none;
            `;

            bell.appendChild(badge);
        }

        badge.textContent = count > 99
            ? '99+'
            : count;

        badge.style.display = count > 0
            ? 'flex'
            : 'none';

        bell.setAttribute(
            'aria-label',
            `Notifications, ${count} unread`
        );

    } catch (error) {

        console.error(
            'Unable to load notification count:',
            error
        );
    }
}


/* NOTIFICATION CENTER */

async function notifications() {

    try {

        let records = await api('notifications');

        let currentFilter = 'All';

        let busy = false;


        /* READ STATUS */

        function isRead(record) {

            return record.is_read === true ||
                Number(record.is_read) === 1;
        }


        /* FORMAT DATE */

        function formatNotificationDate(value) {

            if (!value) return '';

            const date = new Date(
                String(value).replace(' ', 'T')
            );

            if (Number.isNaN(date.getTime())) {

                return String(value);
            }

            return date.toLocaleDateString(
                'en-PH',
                {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                }
            ) + ' · ' +

            date.toLocaleTimeString(
                'en-PH',
                {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                }
            );
        }


        /* TODAY OR EARLIER */

        function isToday(value) {

            const date = new Date(
                String(value).replace(' ', 'T')
            );

            return date.toDateString() ===
                new Date().toDateString();
        }


        /* NOTIFICATION CATEGORY */

        function getNotificationType(message) {

            const text = String(message)
                .toLowerCase();

            if (text.includes('overdue')) {

                return {
                    title: 'Overdue Schedule',
                    icon: '!',
                    color: '#b42318',
                    background: '#fde8e8'
                };
            }

            if (text.includes('rejected')) {

                return {
                    title: 'Request Rejected',
                    icon: '×',
                    color: '#b42318',
                    background: '#fde8e8'
                };
            }

            if (text.includes('approved')) {

                return {
                    title: 'Request Approved',
                    icon: '✓',
                    color: '#205a39',
                    background: '#e5f3e8'
                };
            }

            if (
                text.includes('assigned') ||
                text.includes('assignment')
            ) {

                return {
                    title: 'Complaint Assignment',
                    icon: '♙',
                    color: '#205a39',
                    background: '#e5f3e8'
                };
            }

            if (
                text.includes('hearing') ||
                text.includes('mediation') ||
                text.includes('settlement') ||
                text.includes('reminder')
            ) {

                return {
                    title: 'Schedule Notification',
                    icon: '◷',
                    color: '#946200',
                    background: '#fff3d6'
                };
            }

            if (
    text.includes('requested approval') ||
    text.includes('submitted an approval request') ||
    text.includes('submitted an update request')
) {

                return {
                    title: 'Approval Request',
                    icon: '≡',
                    color: '#205a39',
                    background: '#e5f3e8'
                };
            }

            return {
                title: 'System Notification',
                icon: 'i',
                color: '#475569',
                background: '#eef2f6'
            };
        }


        /* CREATE MODAL */

        const modalElement = modal(`

            <style>

                .cp-notification-header {

                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:12px;
                    margin-bottom:8px;
                }

                .cp-notification-header h2 {

                    margin:0;
                }

                .cp-notification-close {

                    border:0;
                    background:transparent;
                    cursor:pointer;
                    font-size:25px;
                    color:#374151;
                }

                .cp-notification-toolbar {

                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    flex-wrap:wrap;
                    gap:10px;
                    margin:14px 0;
                }

                .cp-notification-count {

                    color:#6b7280;
                    font-size:13px;
                }

                .cp-notification-link {

                    background:transparent;
                    border:0;
                    padding:4px 0;
                    color:#205a39;
                    cursor:pointer;
                    font-size:12px;
                    font-weight:600;
                }

                .cp-notification-link:hover {

                    text-decoration:underline;
                }

                .cp-notification-link:disabled {

                    opacity:.5;
                    cursor:default;
                }

                .cp-notification-filters {

                    display:flex;
                    gap:8px;
                    padding-bottom:14px;
                    border-bottom:1px solid #e5e7eb;
                }

                .cp-notification-filter {

                    border:1px solid #d1d5db;
                    border-radius:6px;
                    padding:8px 16px;
                    background:white;
                    color:#374151;
                    font-size:13px;
                    cursor:pointer;
                }

                .cp-notification-filter.active {

                    background:#205a39;
                    color:white;
                    border-color:#205a39;
                }

                .cp-notification-list {

                    max-height:55vh;
                    overflow-y:auto;
                    padding:4px 5px 4px 0;
                    scrollbar-width:thin;
                }

                .cp-notification-group {

                    font-size:11px;
                    font-weight:700;
                    color:#6b7280;
                    letter-spacing:1px;
                    margin:18px 0 10px;
                }

                .cp-notification-item {

                    display:flex;
                    align-items:flex-start;
                    gap:12px;
                    padding:14px;
                    border:1px solid #e5e7eb;
                    border-radius:8px;
                    background:white;
                    margin-bottom:9px;
                }

                .cp-notification-item.unread {

                    background:#f1f8f3;
                    border-color:#d5e7da;
                }

                .cp-notification-icon {

                    width:38px;
                    height:38px;
                    flex-shrink:0;
                    border-radius:8px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    font-size:22px;
                    font-weight:700;
                }

                .cp-notification-content {

                    flex:1;
                    min-width:0;
                }

                .cp-notification-title {

                    font-size:14px;
                    font-weight:700;
                    color:#24352a;
                    margin-bottom:5px;
                }

                .cp-notification-message {

                    font-size:13px;
                    line-height:1.5;
                    color:#374151;
                    overflow-wrap:anywhere;
                }

                .cp-notification-date {

                    font-size:11px;
                    color:#6b7280;
                    margin-top:6px;
                }

                .cp-notification-actions {

                    display:flex;
                    flex-wrap:wrap;
                    gap:14px;
                    margin-top:8px;
                }

                .cp-notification-dot {

                    width:8px;
                    height:8px;
                    background:#267a42;
                    border-radius:50%;
                    flex-shrink:0;
                    margin-top:6px;
                }

                .cp-notification-empty {

                    padding:45px 15px;
                    text-align:center;
                    color:#6b7280;
                    font-size:14px;
                }

                .cp-notification-empty strong {

                    display:block;
                    color:#374151;
                    margin-bottom:8px;
                }

                @media(max-width:600px) {

                    .cp-notification-item {

                        padding:10px;
                        gap:8px;
                    }

                    .cp-notification-filter {

                        padding:7px 12px;
                    }

                    .cp-notification-icon {

                        width:30px;
                        height:30px;
                        font-size:17px;
                    }
                }

            </style>


            <div class="cp-notification-header">

                <h2>Notifications</h2>

                <button
                    type="button"
                    class="cp-notification-close"
                    data-close-modal
                    aria-label="Close notifications"
                >
                    ×
                </button>

            </div>


            <div class="cp-notification-toolbar">

                <span
                    id="cpNotificationUnread"
                    class="cp-notification-count"
                ></span>

                <button
                    type="button"
                    id="cpMarkAllRead"
                    class="cp-notification-link"
                >
                    Mark all as read
                </button>

            </div>


            <div class="cp-notification-filters">

                <button
                    type="button"
                    class="cp-notification-filter active"
                    data-notification-filter="All"
                >
                    All
                </button>

                <button
                    type="button"
                    class="cp-notification-filter"
                    data-notification-filter="Unread"
                >
                    Unread
                </button>

                <button
                    type="button"
                    class="cp-notification-filter"
                    data-notification-filter="Read"
                >
                    Read
                </button>

            </div>


            <div
                id="cpNotificationList"
                class="cp-notification-list"
            ></div>

        `);


        modalElement.style.width = '680px';

        modalElement.style.maxWidth =
            'calc(100vw - 32px)';

        modalElement.style.boxSizing = 'border-box';


        const list = modalElement.querySelector(
            '#cpNotificationList'
        );

        const unreadLabel = modalElement.querySelector(
            '#cpNotificationUnread'
        );

        const markAllButton = modalElement.querySelector(
            '#cpMarkAllRead'
        );


        /* RENDER INDIVIDUAL NOTIFICATION */

        function renderNotification(record) {

            const read = isRead(record);

            const type = getNotificationType(
                record.message
            );

            const notificationId = Number(
                record.notification_id
            );

            const link = String(record.link || '');

const validLink =
    /^(complaint|request):\d+$/.test(link);

const linkType = validLink
    ? link.split(':')[0]
    : '';

const linkId = validLink
    ? Number(link.split(':')[1])
    : null;


            return `

                <div class="cp-notification-item ${
                    read ? '' : 'unread'
                }">

                    <div
                        class="cp-notification-icon"
                        style="
                            background:${type.background};
                            color:${type.color};
                        "
                    >
                        ${esc(type.icon)}
                    </div>


                    <div class="cp-notification-content">

                        <div class="cp-notification-title">

                            ${esc(type.title)}

                        </div>


                        <div class="cp-notification-message">

                            ${esc(record.message)}

                        </div>


                        <div class="cp-notification-date">

                            ${esc(formatNotificationDate(
                                record.created_at
                            ))}

                        </div>


                        <div class="cp-notification-actions">

                            ${
                                validLink

                                ? `
                                    <button
                                        type="button"
                                        class="cp-notification-link"
                                        data-open-notification="${notificationId}"
                                        data-link-type="${linkType}"
data-link-id="${linkId}"
>
    ${linkType === 'request'
        ? 'View Request'
        : 'View Complaint'}
                                    </button>
                                `

                                : ''
                            }


                            ${
                                !read

                                ? `
                                    <button
                                        type="button"
                                        class="cp-notification-link"
                                        data-mark-notification="${notificationId}"
                                    >
                                        Mark as read
                                    </button>
                                `

                                : ''
                            }

                        </div>

                    </div>


                    ${
                        !read

                        ? '<span class="cp-notification-dot"></span>'

                        : ''
                    }

                </div>
            `;
        }


        /* RENDER NOTIFICATION LIST */

        function renderList() {

            const unreadCount = records.filter(
                record => !isRead(record)
            ).length;

            unreadLabel.textContent =

                `${unreadCount} unread notification${
                    unreadCount === 1 ? '' : 's'
                }`;

            markAllButton.disabled =
                busy || unreadCount === 0;


            modalElement.querySelectorAll(
                '[data-notification-filter]'
            ).forEach(button => {

                button.classList.toggle(

                    'active',

                    button.dataset.notificationFilter ===
                        currentFilter
                );
            });


            const filtered = records.filter(record => {

                if (currentFilter === 'Unread') {

                    return !isRead(record);
                }

                if (currentFilter === 'Read') {

                    return isRead(record);
                }

                return true;
            });


            filtered.sort((a, b) => {

                return String(b.created_at)
                    .localeCompare(String(a.created_at))

                    || Number(b.notification_id) -
                       Number(a.notification_id);
            });


            const today = filtered.filter(
                record => isToday(record.created_at)
            );

            const earlier = filtered.filter(
                record => !isToday(record.created_at)
            );


            let html = '';


            if (today.length) {

                html += `

                    <div class="cp-notification-group">
                        TODAY
                    </div>

                    ${today.map(renderNotification).join('')}
                `;
            }


            if (earlier.length) {

                html += `

                    <div class="cp-notification-group">
                        EARLIER
                    </div>

                    ${earlier.map(renderNotification).join('')}
                `;
            }


            if (!html) {

                const message = currentFilter === 'Unread'

                    ? 'You have no unread notifications.'

                    : currentFilter === 'Read'

                        ? 'No read notifications yet.'

                        : 'New notifications will appear here.';


                html = `

                    <div class="cp-notification-empty">

                        <strong>No notifications</strong>

                        ${esc(message)}

                    </div>
                `;
            }


            list.innerHTML = html;
        }


        /* MARK ONE NOTIFICATION */

        async function markOne(notificationId) {

            await api('mark_notification', {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    notification_id: notificationId
                })
            });


            records = records.map(record => {

                if (
                    Number(record.notification_id) ===
                    notificationId
                ) {

                    return {
                        ...record,
                        is_read: 1
                    };
                }

                return record;
            });
        }


        /* FILTER BUTTONS */

        modalElement.querySelectorAll(
            '[data-notification-filter]'
        ).forEach(button => {

            button.addEventListener('click', () => {

                currentFilter =
                    button.dataset.notificationFilter;

                renderList();
            });
        });


        /* MARK ALL AS READ */

        markAllButton.addEventListener(
            'click',
            async () => {

                if (busy) return;

                busy = true;

                markAllButton.disabled = true;

                markAllButton.textContent = 'Updating...';


                try {

                    const unread = records.filter(
                        record => !isRead(record)
                    );

                    for (const record of unread) {

                        await markOne(
                            Number(record.notification_id)
                        );
                    }

                } catch (error) {

                    alert(
                        'Unable to mark all notifications: ' +
                        error.message
                    );

                } finally {

                    busy = false;

                    markAllButton.textContent =
                        'Mark all as read';

                    renderList();

                    await refreshNotificationCount();
                }
            }
        );


        /* NOTIFICATION ACTIONS */

        list.addEventListener('click', async event => {

            const markButton = event.target.closest(
                '[data-mark-notification]'
            );

            const openButton = event.target.closest(
                '[data-open-notification]'
            );

            if (busy) return;


            if (markButton) {

                busy = true;

                markButton.disabled = true;

                try {

                    await markOne(
                        Number(
                            markButton.dataset.markNotification
                        )
                    );

                } catch (error) {

                    alert(error.message);

                } finally {

                    busy = false;

                    renderList();

                    await refreshNotificationCount();
                }

                return;
            }


            if (openButton) {

                busy = true;

                openButton.disabled = true;

                try {

                    const notificationId = Number(
                        openButton.dataset.openNotification
                    );

                    const linkType =
    openButton.dataset.linkType;

const linkId = Number(
    openButton.dataset.linkId
);

                    const record = records.find(
                        item =>
                            Number(item.notification_id) ===
                            notificationId
                    );


                    if (record && !isRead(record)) {

                        await markOne(notificationId);
                    }

                    await refreshNotificationCount();

                    closeModal();

                    if (linkType === 'request') {

    await load('requests', linkId);

} else if (linkType === 'complaint') {

    await window.viewComplaint(linkId);

}

                } catch (error) {

                    alert(
                        error.message ||
                        'Unable to open complaint.'
                    );

                } finally {

                    busy = false;

                    if (modalElement.isConnected) {

                        renderList();
                    }
                }
            }
        });


        renderList();

        await refreshNotificationCount();


    } catch (error) {

        console.error(error);

        alert(
            'Unable to load notifications: ' +
            error.message
        );
    }
}


/* KEEP EXISTING COMPLAINT NOTIFICATION FUNCTION */

window.openComplaintNotification = async function (
    notificationId,
    complaintId
) {

    try {

        await api('mark_notification', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                notification_id: Number(notificationId)
            })
        });

        await refreshNotificationCount();

        closeModal();

        await window.viewComplaint(
            Number(complaintId)
        );

    } catch (error) {

        alert(
            error.message ||
            'Unable to open this complaint notification.'
        );
    }
};


/* INITIALIZE NOTIFICATION COUNTER */

refreshNotificationCount();


/* REFRESH COUNTER EVERY 30 SECONDS */

setInterval(() => {

    if (!document.hidden) {

        refreshNotificationCount();
    }

}, 30000);

/* =========================================================
   PAGE LOADER
========================================================= */

async function load(p, requestId = null) {

    // Change page title
    title.textContent =
        p === 'requests'
            ? 'Approval Requests'
            : p[0].toUpperCase() + p.slice(1);

    // Show loading message immediately
    app.innerHTML = `
        <div class="card center">
            Loading...
        </div>
    `;

   try {

    // Wait for the selected page to completely load
   if (p === 'dashboard') {

    await window.renderDashboard();

    } else if (p === 'complaints') {

        await complaints();

    } else if (p === 'requests') {

    await window.requests(requestId);

    } else if (p === 'users') {

        await users();

    } else if (p === 'audit') {

        await audit();

    } else if (p === 'reports') {

    await window.reports();

    } else {

        await profile();

    
}

    } catch (error) {

        console.error('Unable to load page:', error);

        app.innerHTML = `
            <div class="card center">

                <h2>Unable to Load Page</h2>

                <p>
                    ${esc(error.message || 'An unexpected error occurred.')}
                </p>

                <button
                    class="btn"
                    type="button"
                    onclick="load('${p}')"
                >
                    Try Again
                </button>

            </div>
        `;

    }
}


// Navigation buttons
document.querySelectorAll('[data-page]').forEach(button => {

    button.addEventListener('click', () => {

        load(button.dataset.page);

    });

});


// Notification bell
document.querySelector('#bell').addEventListener(
    'click',
    notifications
);

/* =========================================================
   GLOBAL MODAL CLOSE SYSTEM
========================================================= */

modalRoot.addEventListener(
    'click',
    e => {

        if (
            e.target.closest(
                '[data-close-modal]'
            )
        ) {

            e.preventDefault();

            closeModal();

            return;

        }


        if (
            e.target.matches(
                '[data-modal-overlay]'
            )
        ) {

            closeModal();

        }

    }
);


document.addEventListener(
    'keydown',
    e => {

        if (

            e.key === 'Escape' &&

            modalRoot.innerHTML

        ) {

            closeModal();

        }

    }
);


/* =========================================================
   EXPOSE FUNCTIONS TO HTML BUTTONS
========================================================= */

Object.assign(
    window,
    {

        closeModal,

        complaints,

        openComplaint,

        viewComplaint,

        updateComplaint,

        requests,

        reviewRequest,

        notifications,

        load

    }
);

/* =========================================================
   INITIAL PAGE
========================================================= */

function initializeApp() {

    // Make sure the Dashboard component exists first
    if (
        typeof window.renderDashboard !== 'function'
    ) {

        console.error(
            'Dashboard component was not loaded.'
        );

        return;

    }


    // Load Dashboard immediately
    load('dashboard');

}


// Run immediately because app.js is loaded
// after the #app element and all components.
initializeApp();

/* =========================================================
   AUTOMATIC SESSION TIMEOUT
========================================================= */

(function () {

    let timeout = 900;
    let warningTime = 60;

    let expiresAt = 0;
    let lastActivitySent = 0;

    let warningBox = null;
    let loggingOut = false;
    let refreshing = false;


    /* AUTOMATIC LOGOUT */

    function logout() {

        if (loggingOut) return;

        loggingOut = true;

        window.location.replace(
            'login/logout.php'
        );

    }


    /* CLOSE WARNING */

    function closeWarning() {

        if (warningBox) {

            warningBox.remove();

            warningBox = null;

        }

    }


    /* SHOW SIMPLE WARNING */

    function showWarning() {

        if (warningBox || loggingOut) return;

        warningBox = document.createElement('div');

        warningBox.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 99999;
        `;

        warningBox.innerHTML = `

            <div style="
                background: white;
                width: 380px;
                max-width: 90%;
                padding: 24px;
                border-radius: 8px;
                box-shadow: 0 8px 30px rgba(0,0,0,.15);
                color: #334155;
            ">

                <h3 style="
                    margin: 0 0 14px;
                    color: #205a39;
                ">
                    Session Expiring
                </h3>

                <p style="
                    font-size: 14px;
                    line-height: 1.6;
                    margin: 0 0 12px;
                ">
                    Your session will automatically end
                    due to inactivity.
                </p>

                <p style="
                    font-size: 14px;
                    margin-bottom: 20px;
                ">
                    Time remaining:
                    <strong id="sessionCountdown"
                        style="color:#b91c1c;">
                        60 seconds
                    </strong>
                </p>

                <div style="
                    display: flex;
                    justify-content: flex-end;
                    gap: 8px;
                ">

                    <button
                        type="button"
                        id="sessionLogout"
                        style="
                            padding: 9px 14px;
                            border: 1px solid #cbd5e1;
                            border-radius: 6px;
                            background: white;
                            color: #475569;
                            cursor: pointer;
                        "
                    >
                        Log Out
                    </button>

                    <button
                        type="button"
                        id="sessionStay"
                        style="
                            padding: 9px 14px;
                            border: none;
                            border-radius: 6px;
                            background: #205a39;
                            color: white;
                            cursor: pointer;
                        "
                    >
                        Stay Logged In
                    </button>

                </div>

            </div>

        `;

        document.body.appendChild(warningBox);

        document.getElementById(
            'sessionLogout'
        ).onclick = logout;

        document.getElementById(
            'sessionStay'
        ).onclick = function () {

            refreshActivity(true);

        };

    }


    /* SESSION API REQUEST */

    async function sessionRequest(action, method) {

        const response = await fetch(
            'api.php?action=' + action,
            {
                method: method,
                cache: 'no-store',
                credentials: 'same-origin'
            }
        );

        if (response.status === 401) {

            logout();

            return null;

        }

        if (!response.ok) {

            throw new Error(
                'Unable to check session.'
            );

        }

        return await response.json();

    }


    /* REFRESH USER ACTIVITY */

    async function refreshActivity(force = false) {

        if (loggingOut || refreshing) return;

        if (warningBox && !force) return;

        const now = Date.now();

        if (expiresAt && now >= expiresAt) {

            logout();

            return;

        }

        if (
            !force &&
            now - lastActivitySent < 5000
        ) {

            return;

        }

        refreshing = true;

        try {

            const result = await sessionRequest(
                'activity',
                'POST'
            );

            if (!result || loggingOut) return;

            expiresAt = Date.now() +
                Number(result.remaining) * 1000;

            lastActivitySent = Date.now();

            closeWarning();

        } catch (error) {

            console.warn(
                'Session activity error:',
                error
            );

        } finally {

            refreshing = false;

        }

    }


    /* CHECK SESSION COUNTDOWN */

    function checkSession() {

        if (loggingOut || !expiresAt) return;

        const remaining = Math.max(
            0,
            Math.ceil(
                (expiresAt - Date.now()) / 1000
            )
        );

        if (remaining <= 0) {

            logout();

            return;

        }

        if (remaining <= warningTime) {

            showWarning();

            const countdown =
                document.getElementById(
                    'sessionCountdown'
                );

            if (countdown) {

                countdown.textContent =
                    remaining +
                    (remaining === 1
                        ? ' second'
                        : ' seconds');

            }

        }

    }


    /* DETECT USER ACTIVITY */

    [
        'click',
        'mousemove',
        'keydown',
        'scroll',
        'touchstart'
    ].forEach(eventName => {

        window.addEventListener(

            eventName,

            function (event) {

                if (!event.isTrusted) return;

                refreshActivity();

            },

            {
                passive: true,
                capture: true
            }

        );

    });


    /* CHECK WHEN RETURNING TO THE TAB */

    document.addEventListener(
        'visibilitychange',
        function () {

            if (!document.hidden) {

                checkSession();

            }

        }
    );


    /* INITIALIZE SESSION */

    async function initializeSession() {

        try {

            const result = await sessionRequest(
                'session_status',
                'GET'
            );

            if (!result || loggingOut) return;

            timeout = Number(result.timeout);

            warningTime = Number(result.warning);

            expiresAt = Date.now() +
                Number(result.remaining) * 1000;

            checkSession();

        } catch (error) {

            console.error(
                'Session initialization failed:',
                error
            );

        }

    }


    initializeSession();

    setInterval(checkSession, 1000);

})();

/* =========================================================
   AUTOMATIC HEARING AND MEDIATION ALARM
========================================================= */

(function () {

    let audioContext = null;
    let checking = false;
    let alarmBox = null;

    const displayed = new Set();

    /* ENABLE ALARM SOUND */

    function enableAudio() {

        try {

            const AudioContext =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioContext) return;

            if (!audioContext) {
                audioContext = new AudioContext();
            }

            if (audioContext.state === 'suspended') {
                audioContext.resume().catch(() => {});
            }

        } catch (error) {
            console.warn('Alarm audio unavailable.');
        }
    }

    document.addEventListener('click', enableAudio);
    document.addEventListener('keydown', enableAudio);

    /* PLAY ALARM SOUND */

    function playAlarm() {

        if (
            !audioContext ||
            audioContext.state !== 'running'
        ) {
            return;
        }

        try {

            const start = audioContext.currentTime;

            for (let i = 0; i < 3; i++) {

                const oscillator =
                    audioContext.createOscillator();

                const gain =
                    audioContext.createGain();

                oscillator.type = 'sine';
                oscillator.frequency.value = 880;

                oscillator.connect(gain);
                gain.connect(audioContext.destination);

                const time = start + i * 0.4;

                gain.gain.setValueAtTime(0.15, time);

                gain.gain.exponentialRampToValueAtTime(
                    0.001,
                    time + 0.25
                );

                oscillator.start(time);
                oscillator.stop(time + 0.3);
            }

        } catch (error) {
            console.warn('Unable to play alarm sound.');
        }
    }

    /* CLOSE ALARM */

    function closeAlarm() {

        if (alarmBox) {
            alarmBox.remove();
            alarmBox = null;
        }
    }

    /* PREVENT REPEATED ALARMS */

    function alreadyDisplayed(id) {

        if (displayed.has(id)) {
            return true;
        }

        try {

            return localStorage.getItem(
                'complaintpro_alarm_' + id
            ) === '1';

        } catch (error) {

            return false;
        }
    }

    function rememberAlarm(id) {

        displayed.add(id);

        try {

            localStorage.setItem(
                'complaintpro_alarm_' + id,
                '1'
            );

        } catch (error) {
            // In-memory protection remains available.
        }
    }

    /* SHOW ALARM POP-UP */

    function showAlarm(record) {

        if (alarmBox) return;

        const notificationId =
            Number(record.notification_id);

        const complaintId =
            Number(String(record.link).split(':')[1]);

        const isMediation =
            String(record.message)
                .toLowerCase()
                .includes('mediation');

        const scheduleType = isMediation
            ? 'Mediation'
            : 'Hearing';

        alarmBox = document.createElement('div');

        alarmBox.setAttribute('role', 'alert');

        alarmBox.style.cssText = `
            position: fixed;
            right: 24px;
            bottom: 24px;
            width: 420px;
            max-width: calc(100vw - 48px);
            background: white;
            border: 1px solid #fecaca;
            border-left: 5px solid #dc2626;
            border-radius: 10px;
            padding: 22px;
            box-sizing: border-box;
            box-shadow: 0 10px 35px rgba(0,0,0,.18);
            z-index: 99990;
            color: #334155;
        `;

        alarmBox.innerHTML = `

            <div style="
                display:flex;
                align-items:center;
                gap:12px;
                margin-bottom:16px;
            ">

                <div style="
                    background:#fee2e2;
                    color:#dc2626;
                    width:44px;
                    height:44px;
                    border-radius:10px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    font-size:24px;
                ">
                    &#9200;
                </div>

                <div>

                    <div style="
                        color:#b91c1c;
                        font-size:11px;
                        font-weight:700;
                        letter-spacing:1px;
                    ">
                        SCHEDULE ALARM
                    </div>

                    <h3 style="
                        margin:4px 0 0;
                        color:#1f2937;
                        font-size:17px;
                    ">
                        Upcoming ${scheduleType} Alert!
                    </h3>

                </div>

            </div>

            <p style="
                font-size:14px;
                line-height:1.6;
                margin:0 0 20px;
            ">
                ${esc(
                    String(record.message)
                        .replace(/^ALARM:\s*/i, '')
                )}
            </p>

            <div style="
                display:flex;
                justify-content:flex-end;
                gap:8px;
                flex-wrap:wrap;
            ">

                <button
                    type="button"
                    data-alarm-dismiss
                    style="
                        background:white;
                        border:1px solid #d1d5db;
                        border-radius:6px;
                        padding:10px 14px;
                        color:#475569;
                        cursor:pointer;
                    "
                >
                    Dismiss
                </button>

                <button
                    type="button"
                    data-alarm-view
                    style="
                        background:#205a39;
                        border:0;
                        border-radius:6px;
                        padding:10px 14px;
                        color:white;
                        cursor:pointer;
                    "
                >
                    View Complaint
                </button>

            </div>
        `;

        document.body.appendChild(alarmBox);

        rememberAlarm(notificationId);

        playAlarm();

        alarmBox.querySelector(
            '[data-alarm-dismiss]'
        ).onclick = closeAlarm;

        alarmBox.querySelector(
            '[data-alarm-view]'
        ).onclick = async function () {

            if (modalRoot.querySelector('.modal')) {

                alert(
                    'Please finish or close your current form first.'
                );

                return;
            }

            closeAlarm();

            await window.openComplaintNotification(
                notificationId,
                complaintId
            );
        };
    }

    /* CHECK FOR NEW ALARMS */

    async function checkAlarms() {

        if (
            checking ||
            alarmBox ||
            document.hidden
        ) {
            return;
        }

        checking = true;

        try {

            const records = await api('notifications');

            if (!Array.isArray(records)) return;

            const alarms = records.filter(record => {

                const message =
                    String(record.message || '');

                const createdAt = new Date(
                    String(record.created_at)
                        .replace(' ', 'T') + '+08:00'
                ).getTime();

                const age = Date.now() - createdAt;

                return (

                    Number(record.is_read) === 0 &&

                    /^ALARM:/i.test(message) &&

                    /^complaint:\d+$/.test(
                        String(record.link || '')
                    ) &&

                    age >= 0 &&

                    age < 3600000 &&

                    !alreadyDisplayed(
                        Number(record.notification_id)
                    )
                );
            });

            alarms.sort((a, b) =>
                Number(a.notification_id) -
                Number(b.notification_id)
            );

            if (alarms.length > 0) {

                showAlarm(alarms[0]);
            }

        } catch (error) {

            console.warn(
                'Alarm check unavailable:',
                error.message
            );

        } finally {

            checking = false;
        }
    }

    /* AUTOMATIC CHECK EVERY 30 SECONDS */

    checkAlarms();

    setInterval(checkAlarms, 30000);

    document.addEventListener(
        'visibilitychange',
        function () {

            if (!document.hidden) {
                checkAlarms();
            }
        }
    );

})();