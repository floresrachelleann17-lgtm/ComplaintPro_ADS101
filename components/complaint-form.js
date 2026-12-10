window.openComplaint = async function () {

    try {

        const [residents, categories, officers] = await Promise.all([
            api('residents'),
            api('categories'),
            api('officers')
        ]);

        // Prevent selecting past dates.
        const now = new Date();

        now.setMinutes(
            now.getMinutes() - now.getTimezoneOffset()
        );

        const minDateTime = now.toISOString().slice(0, 16);


        const modalElement = modal(`

            <div class="mh">

                <div>
                    <h2>Add Complaint & Resident</h2>
                    <small>Register a new complaint</small>
                </div>

                <button
                    type="button"
                    data-close-modal
                    aria-label="Close"
                >
                    ×
                </button>

            </div>


            <form
                id="complaintForm"
                class="complaint-edit"
            >

                <!-- RESIDENT INFORMATION -->

                <section class="edit-section">

                    <h3 class="edit-section-title">
                        Resident Information
                    </h3>

                    <div class="edit-section-body">

                        <div class="grid">

                            <label>
                                Existing Resident

                                <select name="resident_id">

                                    <option value="">
                                        --  Resident's Below --
                                    </option>

                                    ${residents.map(resident => `
                                        <option value="${resident.resident_id}">
                                            ${esc(resident.full_name)}
                                        </option>
                                    `).join('')}

                                </select>

                            </label>

                            <label>
                                Resident Name

                                <input
                                    type="text"
                                    name="resident_name"
                                >
                            </label>

                            <label>
                                Contact Number

                                <input
                                    type="tel"
                                    name="contact_no"
                                    inputmode="numeric"
                                    pattern="[0-9]{11}"
                                    minlength="11"
                                    maxlength="11"
                                    title="Contact number must contain exactly 11 digits."
                                >
                            </label>

                            <label>
                                Address

                                <input
                                    type="text"
                                    name="address"
                                >
                            </label>

                        </div>

                    </div>

                </section>


                <!-- COMPLAINT INFORMATION -->

                <section class="edit-section">

                    <h3 class="edit-section-title">
                        Complaint Information
                    </h3>

                    <div class="edit-section-body">

                        <div class="grid">

                            <label>
                                Category

                                <select name="category_id">

                                    <option value="">
                                        Select Category
                                    </option>

                                    ${categories.map(category => `
                                        <option value="${category.category_id}">
                                            ${esc(category.category_name)}
                                        </option>
                                    `).join('')}

                                </select>

                            </label>

                            <label>
                                Complaint Title

                                <input
                                    type="text"
                                    name="title"
                                    required
                                >
                            </label>

                            <label class="edit-full">
                                Description

                                <textarea
                                    name="description"
                                    rows="4"
                                    required
                                ></textarea>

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
                                type="checkbox"
                                id="hasRespondent"
                            >

                            This complaint has a respondent

                        </label>

                        <div
                            id="respondentFields"
                            class="grid hidden"
                        >

                            <label>
                                Respondent Name

                                <input
                                    type="text"
                                    name="respondent_name"
                                >
                            </label>

                            <label>
                                Respondent Contact

                                <input
                                    type="tel"
                                    name="respondent_contact_no"
                                    inputmode="numeric"
                                    pattern="[0-9]{11}"
                                    minlength="11"
                                    maxlength="11"
                                    title="Contact number must contain exactly 11 digits."
                                >
                            </label>

                            <label class="edit-full">
                                Respondent Address

                                <input
                                    type="text"
                                    name="respondent_address"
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
                                        type="checkbox"
                                        id="requiresHearing"
                                    >

                                    Requires hearing

                                </label>

                                <div
                                    id="hearingFields"
                                    class="hidden"
                                >

                                    <label>
                                        Hearing Date & Time

                                        <input
                                            type="datetime-local"
                                            name="hearing_date"
                                            min="${minDateTime}"
                                        >
                                    </label>

                                </div>

                            </div>


                            <div>

                                <label class="check">

                                    <input
                                        type="checkbox"
                                        id="requiresSettlement"
                                    >

                                    Requires amicable settlement / mediation

                                </label>

                                <div
                                    id="settlementFields"
                                    class="hidden"
                                >

                                    <label>
                                        Settlement / Mediation Date & Time

                                        <input
                                            type="datetime-local"
                                            name="settlement_date"
                                            min="${minDateTime}"
                                        >
                                    </label>

                                </div>

                            </div>

                        </div>

                    </div>

                </section>


                <!-- OFFICER ASSIGNMENT -->

                ${
                    CURRENT_ROLE === 'Admin' ||
                    CURRENT_ROLE === 'Secretary'

                    ? `

                        <section class="edit-section">

                            <h3 class="edit-section-title">
                                Officer Assignment
                            </h3>

                            <div class="edit-section-body">

                                <label>
                                    Assign Officer

                                    <select name="assigned_officer_id">

                                        <option value="">
                                            Assign later
                                        </option>

                                        ${officers.map(officer => `
                                            <option value="${officer.user_id}">
                                                ${esc(officer.full_name)}
                                            </option>
                                        `).join('')}

                                    </select>

                                </label>

                            </div>

                        </section>

                    ` : ''
                }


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
                        Create Complaint
                    </button>

                </div>

            </form>

        `);


                // =========================================
        // EXISTING RESIDENT AUTO-FILL
        // =========================================

        const residentSelect =
            modalElement.querySelector('[name="resident_id"]');

        const residentName =
            modalElement.querySelector('[name="resident_name"]');

        const residentContact =
            modalElement.querySelector('[name="contact_no"]');

        const residentAddress =
            modalElement.querySelector('[name="address"]');

        function syncResidentFields() {

            const selectedResident = residents.find(
                resident =>
                    String(resident.resident_id) ===
                    String(residentSelect.value)
            );

            const fields = [
                residentName,
                residentContact,
                residentAddress
            ];

            if (selectedResident) {

                residentName.value =
                    selectedResident.full_name || '';

                residentContact.value =
                    selectedResident.contact_no || '';

                residentAddress.value =
                    selectedResident.address || '';

                fields.forEach(field => {

                    field.readOnly = true;
                    field.required = false;

                    field.style.backgroundColor = '#f1f5f9';
                    field.style.color = '#64748b';
                    field.style.cursor = 'not-allowed';

                });

            } else {

                fields.forEach(field => {

                    field.value = '';
                    field.readOnly = false;
                    field.required = true;

                    field.style.backgroundColor = '';
                    field.style.color = '';
                    field.style.cursor = '';

                });

            }
        }

        residentSelect.addEventListener(
            'change',
            syncResidentFields
        );

        syncResidentFields();


        // =========================================
        // RESPONDENT TOGGLE
        // =========================================

        const hasRespondent =
            modalElement.querySelector('#hasRespondent');

        const respondentFields =
            modalElement.querySelector('#respondentFields');

        hasRespondent.addEventListener('change', () => {

            respondentFields.classList.toggle(
                'hidden',
                !hasRespondent.checked
            );

        });


        // =========================================
        // HEARING TOGGLE
        // =========================================

        const requiresHearing =
            modalElement.querySelector('#requiresHearing');

        const hearingFields =
            modalElement.querySelector('#hearingFields');

        requiresHearing.addEventListener('change', () => {

            hearingFields.classList.toggle(
                'hidden',
                !requiresHearing.checked
            );

        });


        // =========================================
        // SETTLEMENT TOGGLE
        // =========================================

        const requiresSettlement =
            modalElement.querySelector('#requiresSettlement');

        const settlementFields =
            modalElement.querySelector('#settlementFields');

        requiresSettlement.addEventListener('change', () => {

            settlementFields.classList.toggle(
                'hidden',
                !requiresSettlement.checked
            );

        });


        // =========================================
        // CREATE COMPLAINT
        // =========================================

        const form =
            modalElement.querySelector('#complaintForm');

        form.addEventListener('submit', async event => {

            event.preventDefault();

            try {

                const formData = new FormData(form);

                const data = Object.fromEntries(formData);

                data.has_respondent =
                    hasRespondent.checked;

                data.requires_hearing =
                    requiresHearing.checked;

                data.requires_settlement =
                    requiresSettlement.checked;


                // Remove unused respondent information.

                if (!data.has_respondent) {

                    data.respondent_name = '';
                    data.respondent_contact_no = '';
                    data.respondent_address = '';

                }


                // Remove unused hearing date.

                if (!data.requires_hearing) {

                    data.hearing_date = '';

                }


                // Remove unused settlement date.

                if (!data.requires_settlement) {

                    data.settlement_date = '';

                }


                // Prevent submitting past dates.

                const currentDateTime = new Date();


                if (
                    data.requires_hearing &&
                    data.hearing_date
                ) {

                    const hearingDate =
                        new Date(data.hearing_date);

                    if (hearingDate < currentDateTime) {

                        alert(
                            'Hearing date cannot be in the past.'
                        );

                        return;

                    }

                }


                if (
                    data.requires_settlement &&
                    data.settlement_date
                ) {

                    const settlementDate =
                        new Date(data.settlement_date);

                    if (settlementDate < currentDateTime) {

                        alert(
                            'Settlement / mediation date cannot be in the past.'
                        );

                        return;

                    }

                }


                // Submit complaint to the existing backend.

                const result = await api(
                    'create_complaint',
                    {
                        method: 'POST',

                        headers: {
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify(data)
                    }
                );


                alert(
                    'Complaint created: ' +
                    result.tracking_code
                );

                closeModal();

                complaints();


            } catch (err) {

                console.error(err);

                alert(
                    'Unable to create complaint: ' +
                    err.message
                );

            }

        });


    } catch (err) {

        console.error(err);

        alert(
            'Unable to open the complaint form: ' +
            err.message
        );

    }

};