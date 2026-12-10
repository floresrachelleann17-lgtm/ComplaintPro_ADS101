window.updateComplaint = async function (id) {

    try {

        const [complaint, categories, officers] =
            await Promise.all([
                api('complaint&id=' + encodeURIComponent(id)),
                api('categories'),
                api('officers')
            ]);


        // =====================================================
        // FORMAT DATABASE DATETIME FOR datetime-local INPUT
        // =====================================================

        const formatDateTime = value => {

            if (!value) {
                return '';
            }

            return String(value)
                .replace(' ', 'T')
                .slice(0, 16);

        };


        // =====================================================
        // PREVENT PAST DATE SELECTION
        // =====================================================

        const now = new Date();

        now.setMinutes(
            now.getMinutes() - now.getTimezoneOffset()
        );

        const minDateTime =
            now.toISOString().slice(0, 16);

const originalHearingDate =
    formatDateTime(complaint.hearing_date);

const originalSettlementDate =
    formatDateTime(complaint.settlement_date);

const minHearingDateTime =
    originalHearingDate || minDateTime;

const minSettlementDateTime =
    originalSettlementDate || minDateTime;

        const isAdmin =
            CURRENT_ROLE === 'Admin';


        // =====================================================
        // OPEN UPDATE MODAL
        // =====================================================

        const modalElement = modal(`

    <div class="mh">

        <div>
            <h2>
                ${isAdmin
                    ? 'Update Complaint'
                    : 'Request Update for Admin Approval'}
            </h2>

            <small>
                ${isAdmin
                    ? 'Administrator changes are applied immediately.'
                    : 'Changes require Administrator approval.'}
            </small>
        </div>

        <div class="modal-actions">

            <button
                type="button"
                class="btn secondary"
                onclick="viewComplaint(${id})"
            >
                ← Back
            </button>

            <button
                type="button"
                data-close-modal
                aria-label="Close"
            >
                ×
            </button>

        </div>

    </div>


    <form
        id="updateComplaintForm"
        class="complaint-edit"
    >

        <!-- COMPLAINT INFORMATION -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Complaint Information
            </h3>

            <div class="edit-section-body">

                <div class="grid">

                    <label>
                        Complaint Title

                        <input
                            name="title"
                            value="${esc(complaint.title)}"
                            required
                        >
                    </label>

                    <label>
                        Category

                        <select name="category_id">

                            <option value="">
                                Not specified
                            </option>

                            ${categories.map(category => `
                                <option
                                    value="${category.category_id}"
                                    ${String(category.category_id) ===
                                      String(complaint.category_id)
                                        ? 'selected' : ''}
                                >
                                    ${esc(category.category_name)}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <label>
                        Status

                        <select
                            id="updateStatus"
                            name="status"
                        >

                            ${[
                                'Pending',
                                'Under Review',
                                'Scheduled for Hearing',
                                'Under Mediation',
                                'Resolved',
                                'Dismissed'
                            ].map(status => `
                                <option
                                    ${status === complaint.status
                                        ? 'selected' : ''}
                                >
                                    ${status}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <label>
                        Assigned Officer

                        <select name="assigned_officer_id">

                            <option value="">
                                Unassigned
                            </option>

                            ${officers.map(officer => `
                                <option
                                    value="${officer.user_id}"
                                    ${String(officer.user_id) ===
                                      String(complaint.assigned_officer_id || '')
                                        ? 'selected' : ''}
                                >
                                    ${esc(officer.full_name)}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <label class="edit-full">
                        Description

                        <textarea
                            name="description"
                            required
                        >${esc(complaint.description || '')}</textarea>
                    </label>

                </div>

            </div>

        </section>


        <!-- COMPLAINANT INFORMATION -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Complainant Information
            </h3>

            <div class="edit-section-body">

                <div class="grid">

                    <label>
                        Complainant Name

                        <input
                            name="resident_full_name"
                            value="${esc(complaint.resident_name || '')}"
                            required
                        >
                    </label>

                    <label>
                        Contact Number

                        <input
                            type="tel"
                            name="resident_contact_no"
                            value="${esc(complaint.resident_contact || '')}"
                            inputmode="numeric"
                            pattern="[0-9]{11}"
                            minlength="11"
                            maxlength="11"
                            title="Contact number must contain exactly 11 digits."
                        >
                    </label>

                    <label class="edit-full">
                        Address

                        <input
                            name="resident_address"
                            value="${esc(complaint.resident_address || '')}"
                            required
                        >
                    </label>

                </div>

            </div>

        </section>


        <!-- RESPONDENT INFORMATION -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Respondent Information
            </h3>

            <div class="edit-section-body">

                <label class="check">

                    <input
                        id="updateRespondent"
                        type="checkbox"
                        ${Number(complaint.has_respondent)
                            ? 'checked' : ''}
                    >

                    This complaint has a respondent

                </label>

                <div
                    id="updateRespondentFields"
                    class="grid ${Number(complaint.has_respondent)
                        ? '' : 'hidden'}"
                >

                    <label>
                        Respondent Name

                        <input
                            name="respondent_name"
                            value="${esc(complaint.respondent_name || '')}"
                        >
                    </label>

                    <label>
                        Contact Number

                        <input
                            type="tel"
                            name="respondent_contact_no"
                            value="${esc(complaint.respondent_contact_no || '')}"
                            inputmode="numeric"
                            pattern="[0-9]{11}"
                            minlength="11"
                            maxlength="11"
                            title="Contact number must contain exactly 11 digits."
                        >
                    </label>

                    <label class="edit-full">
                        Address

                        <input
                            name="respondent_address"
                            value="${esc(complaint.respondent_address || '')}"
                        >
                    </label>

                </div>

            </div>

        </section>


        <!-- HEARING AND SETTLEMENT -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Hearing & Settlement Information
            </h3>

            <div class="edit-section-body">

                <div class="grid">

                    <div>

                        <label class="check">

                            <input
                                id="updateHearing"
                                type="checkbox"
                                ${Number(complaint.requires_hearing)
                                    ? 'checked' : ''}
                            >

                            Requires hearing

                        </label>

                        <div
                            id="updateHearingFields"
                            class="${Number(complaint.requires_hearing)
                                ? '' : 'hidden'}"
                        >

                            <label>
                                Hearing Date & Time

                                <input
                                    type="datetime-local"
                                    name="hearing_date"
                                    value="${formatDateTime(complaint.hearing_date)}"
                                >
                            </label>

                        </div>

                    </div>

                    <div>

                        <label class="check">

                            <input
                                id="updateSettlement"
                                type="checkbox"
                                ${Number(complaint.requires_settlement)
                                    ? 'checked' : ''}
                            >

                            Requires settlement / mediation

                        </label>

                        <div
                            id="updateSettlementFields"
                            class="${Number(complaint.requires_settlement)
                                ? '' : 'hidden'}"
                        >

                            <label>
                                Settlement / Mediation Date & Time

                                <input
                                    type="datetime-local"
                                    name="settlement_date"
                                    value="${formatDateTime(complaint.settlement_date)}"
                                >
                            </label>

                        </div>

                    </div>

                </div>

            </div>

        </section>


        <!-- SECRETARY APPROVAL REASON -->

        ${isAdmin ? '' : `

            <section class="edit-section">

                <h3 class="edit-section-title">
                    Update Request Information
                </h3>

                <div class="edit-section-body">

                    <label>
                        Reason for Update

                        <textarea
                            name="reason"
                            placeholder="Explain the reason for this update..."
                            required
                        ></textarea>
                    </label>

                    <p class="edit-notice">
                        The requested changes will only be applied
                        after Administrator approval.
                    </p>

                </div>

            </section>

        `}


        <!-- ACTION BUTTONS -->

        <div class="edit-footer">

            <button
                type="button"
                class="btn secondary"
                onclick="closeModal()"
            >
                Cancel
            </button>

            <button
                type="submit"
                class="btn"
            >
                ${isAdmin
                    ? 'Save Update'
                    : 'Send Request for Admin Approval'}
            </button>

        </div>

    </form>

`);


        // =====================================================
        // GET ELEMENTS
        // =====================================================

        const respondentCheckbox =
            modalElement.querySelector(
                '#updateRespondent'
            );

        const respondentFields =
            modalElement.querySelector(
                '#updateRespondentFields'
            );


        const hearingCheckbox =
            modalElement.querySelector(
                '#updateHearing'
            );

        const hearingFields =
            modalElement.querySelector(
                '#updateHearingFields'
            );


        const settlementCheckbox =
            modalElement.querySelector(
                '#updateSettlement'
            );

        const settlementFields =
            modalElement.querySelector(
                '#updateSettlementFields'
            );


        const statusSelect =
            modalElement.querySelector(
                '#updateStatus'
            );


        // =====================================================
        // TOGGLE FUNCTIONS
        // =====================================================

        respondentCheckbox.addEventListener(
            'change',
            () => {

                respondentFields.classList.toggle(
                    'hidden',
                    !respondentCheckbox.checked
                );

            }
        );


        hearingCheckbox.addEventListener(
            'change',
            () => {

                hearingFields.classList.toggle(
                    'hidden',
                    !hearingCheckbox.checked
                );

            }
        );


        settlementCheckbox.addEventListener(
            'change',
            () => {

                settlementFields.classList.toggle(
                    'hidden',
                    !settlementCheckbox.checked
                );

            }
        );


        // =====================================================
        // STATUS AUTOMATICALLY OPENS REQUIRED SCHEDULE
        // =====================================================

        statusSelect.addEventListener(
            'change',
            event => {

                if (
                    event.target.value ===
                    'Scheduled for Hearing'
                ) {

                    hearingCheckbox.checked = true;

                    hearingFields.classList.remove(
                        'hidden'
                    );

                }


                if (
                    event.target.value ===
                    'Under Mediation'
                ) {

                    settlementCheckbox.checked = true;

                    settlementFields.classList.remove(
                        'hidden'
                    );

                }

            }
        );


        // =====================================================
        // SUBMIT UPDATE
        // =====================================================

        const form =
            modalElement.querySelector(
                '#updateComplaintForm'
            );


        form.addEventListener(
            'submit',
            async event => {

                event.preventDefault();


                try {

                    const formData =
                        new FormData(form);


                    const data =
                        Object.fromEntries(
                            formData
                        );


                    const reason =
                        data.reason || '';


                    delete data.reason;


                    // Respondent flag
                    data.has_respondent =
                        respondentCheckbox.checked;


                    // Hearing flag
                    data.requires_hearing =
                        hearingCheckbox.checked;


                    // Settlement flag
                    data.requires_settlement =
                        settlementCheckbox.checked;


                    // Clear respondent data
                    if (!data.has_respondent) {

                        data.respondent_name = '';

                        data.respondent_contact_no = '';

                        data.respondent_address = '';

                    }


                    // Clear hearing date
                    if (!data.requires_hearing) {

                        data.hearing_date = '';

                    }


                    // Clear settlement date
                    if (!data.requires_settlement) {

                        data.settlement_date = '';

                    }


                    // =================================================
                    // CURRENT/FUTURE DATE VALIDATION
                    // =================================================

                    const currentDateTime = new Date();

                    console.log('HEARING DATE DEBUG:', {
    originalHearingDate,
    submittedHearingDate: data.hearing_date,
    formattedSubmittedDate: formatDateTime(data.hearing_date),
    requiresHearing: data.requires_hearing,
    datesMatch:
        formatDateTime(data.hearing_date) === originalHearingDate
});

// Validate hearing date only when it has been changed.
if (
    data.requires_hearing &&
    data.hearing_date &&
    data.hearing_date !== originalHearingDate
) {
    const hearingDate = new Date(data.hearing_date);

    if (hearingDate < currentDateTime) {
        alert('A new hearing date cannot be in the past.');
        return;
    }
}

// Validate mediation date only when it has been changed.
if (
    data.requires_settlement &&
    data.settlement_date &&
    data.settlement_date !== originalSettlementDate
) {
    const settlementDate = new Date(data.settlement_date);

    if (settlementDate < currentDateTime) {
        alert('A new settlement / mediation date cannot be in the past.');
        return;
    }
}


                    // =================================================
                    // RESIDENT DATA
                    // =================================================

                    data.resident = {

                        full_name:
                            data.resident_full_name,

                        contact_no:
                            data.resident_contact_no,

                        address:
                            data.resident_address

                    };


                    delete data.resident_full_name;

                    delete data.resident_contact_no;

                    delete data.resident_address;


                    // =================================================
                    // ADMIN UPDATE
                    // =================================================

                    if (isAdmin) {

                        await api(
                            'admin_update_complaint',
                            {
                                method: 'POST',

                                headers: {
                                    'Content-Type':
                                        'application/json'
                                },

                                body: JSON.stringify({

                                    complaint_id: id,

                                    changes: data

                                })

                            }
                        );


                        alert(
                            'Complaint information updated.'
                        );


                        closeModal();


                        viewComplaint(id);


                    }


// =================================================
// SECRETARY APPROVAL REQUEST
// =================================================

else {

    /*
    |--------------------------------------------------------------------------
    | ONLY SEND FIELDS THAT ACTUALLY CHANGED
    |--------------------------------------------------------------------------
    */

    const requestedChanges = {};


    // Helper for comparing values
    const sameValue = (a, b) => {

        if (
            a === null ||
            a === undefined ||
            a === ''
        ) {
            a = '';
        }

        if (
            b === null ||
            b === undefined ||
            b === ''
        ) {
            b = '';
        }

        return String(a) === String(b);
    };


    /*
    |--------------------------------------------------------------------------
    | BASIC COMPLAINT FIELDS
    |--------------------------------------------------------------------------
    */

    const fieldsToCompare = [

        'title',
        'category_id',
        'status',

        'respondent_name',
        'respondent_contact_no',
        'respondent_address',

        'hearing_date',
        'settlement_date',

        'assigned_officer_id'

    ];


    fieldsToCompare.forEach(field => {

        if (
            !sameValue(
                data[field],
                complaint[field]
            )
        ) {

            requestedChanges[field] =
                data[field];

        }

    });


    /*
    |--------------------------------------------------------------------------
    | DESCRIPTION
    |--------------------------------------------------------------------------
    */

    if (
        !sameValue(
            data.description,
            complaint.description
        )
    ) {

        requestedChanges.description =
            data.description;

    }


    /*
    |--------------------------------------------------------------------------
    | RESPONDENT
    |--------------------------------------------------------------------------
    */

    const currentHasRespondent =
        Number(
            complaint.has_respondent || 0
        );

    const newHasRespondent =
        data.has_respondent
            ? 1
            : 0;


    if (
        currentHasRespondent !==
        newHasRespondent
    ) {

        requestedChanges.has_respondent =
            newHasRespondent;

    }


    /*
    |--------------------------------------------------------------------------
    | HEARING
    |--------------------------------------------------------------------------
    */

    const currentRequiresHearing =
        Number(
            complaint.requires_hearing || 0
        );

    const newRequiresHearing =
        data.requires_hearing
            ? 1
            : 0;


    if (
        currentRequiresHearing !==
        newRequiresHearing
    ) {

        requestedChanges.requires_hearing =
            newRequiresHearing;

    }


    /*
    |--------------------------------------------------------------------------
    | MEDIATION / SETTLEMENT
    |--------------------------------------------------------------------------
    */

    const currentRequiresSettlement =
        Number(
            complaint.requires_settlement || 0
        );

    const newRequiresSettlement =
        data.requires_settlement
            ? 1
            : 0;


    if (
        currentRequiresSettlement !==
        newRequiresSettlement
    ) {

        requestedChanges.requires_settlement =
            newRequiresSettlement;

    }


    /*
    |--------------------------------------------------------------------------
    | RESIDENT / COMPLAINANT
    |--------------------------------------------------------------------------
    */

    const currentResident = {

        full_name:
            complaint.resident_name || '',

        contact_no:
            complaint.resident_contact || '',

        address:
            complaint.resident_address || ''

    };


    const newResident = {

        full_name:
            data.resident?.full_name || '',

        contact_no:
            data.resident?.contact_no || '',

        address:
            data.resident?.address || ''

    };


    const residentChanged =

        !sameValue(
            newResident.full_name,
            currentResident.full_name
        )

        ||

        !sameValue(
            newResident.contact_no,
            currentResident.contact_no
        )

        ||

        !sameValue(
            newResident.address,
            currentResident.address
        );


    if (residentChanged) {

        requestedChanges.resident =
            newResident;

    }


    /*
    |--------------------------------------------------------------------------
    | REMOVE EMPTY VALUES
    |--------------------------------------------------------------------------
    |
    | Don't show blank fields as requested changes.
    |
    */

    Object.keys(
        requestedChanges
    ).forEach(field => {

        const value =
            requestedChanges[field];


        if (
            value === '' ||
            value === null ||
            value === undefined
        ) {

            delete requestedChanges[field];

        }

    });


    /*
    |--------------------------------------------------------------------------
    | CHECK IF THERE ARE ACTUAL CHANGES
    |--------------------------------------------------------------------------
    */

    if (
        Object.keys(
            requestedChanges
        ).length === 0
    ) {

        alert(
            'No changes were made to the complaint.'
        );

        return;

    }


    /*
    |--------------------------------------------------------------------------
    | SEND ONLY ACTUAL CHANGES
    |--------------------------------------------------------------------------
    */

    await api(
        'request_update',
        {
            method: 'POST',

            headers: {
                'Content-Type':
                    'application/json'
            },

            body: JSON.stringify({

                complaint_id: id,

                changes:
                    requestedChanges,

                reason:
                    reason

            })

        }
    );


    alert(
        'Update request sent to the Administrator.'
    );


    closeModal();


    viewComplaint(id);

}


                } catch (err) {

                    console.error(err);


                    alert(
                        'Unable to save update: ' +
                        err.message
                    );

                }

            }
        );


    } catch (err) {

        console.error(err);


        alert(
            'Unable to load complaint update form: ' +
            err.message
        );

    }

};