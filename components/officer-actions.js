
window.assignOfficer = async function (id) {

    if (CURRENT_ROLE !== 'Admin') {
        alert('Only administrators can assign officers.');
        return;
    }

    try {

        const [complaint, officers] =
            await Promise.all([
                api('complaint&id=' + encodeURIComponent(id)),
                api('officers')
            ]);

        const currentOfficer =
            String(complaint.assigned_officer_id || '');

        const availableOfficers = officers.filter(
            officer =>
                String(officer.user_id) !== currentOfficer
        );

        const currentOfficerName = officers.find(
            officer =>
                String(officer.user_id) === currentOfficer
        );

        const modalElement = modal(`

            <h2>
                ${currentOfficer
                    ? 'Reassign Officer'
                    : 'Assign Officer'}
            </h2>

            <p>
                <b>Tracking Code:</b>
                ${esc(complaint.tracking_code)}
            </p>

            <p>
                <b>Current Officer:</b>
                ${esc(
                    currentOfficerName?.full_name ||
                    (currentOfficer
                        ? 'Inactive Officer'
                        : 'Unassigned')
                )}
            </p>

            <hr>

            <form id="assignOfficerForm">

                <label>

                    Select Officer

                    <select name="officer_id" required>

                        <option value="">
                            -- Select an Officer --
                        </option>

                        ${availableOfficers.map(officer => `
                            <option value="${Number(officer.user_id)}">
                                ${esc(officer.full_name)}
                            </option>
                        `).join('')}

                    </select>

                </label>

                ${availableOfficers.length === 0
                    ? '<p>No other active officers available.</p>'
                    : ''}

                <div class="complaint-actions">

                    <button
                        type="submit"
                        class="btn"
                        ${availableOfficers.length === 0
                            ? 'disabled'
                            : ''}
                    >
                        ${currentOfficer
                            ? 'Reassign Officer'
                            : 'Assign Officer'}
                    </button>

                    <button
                        type="button"
                        class="btn"
                        onclick="viewComplaint(${Number(id)})"
                    >
                        Cancel
                    </button>

                </div>

            </form>

        `);

        const form = modalElement.querySelector(
            '#assignOfficerForm'
        );

        form.onsubmit = async function (event) {

            event.preventDefault();

            const officerId = Number(
                form.elements.officer_id.value
            );

            if (!officerId) {
                alert('Please select an officer.');
                return;
            }

            const submitButton =
                form.querySelector('[type="submit"]');

            submitButton.disabled = true;

            try {

                await api('assign_officer', {

                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        complaint_id: Number(id),
                        officer_id: officerId
                    })

                });

                alert(
                    currentOfficer
                        ? 'Officer reassigned successfully.'
                        : 'Officer assigned successfully.'
                );

                await complaints();
                await viewComplaint(id);

            } catch (err) {

                console.error(err);

                alert(
                    'Unable to assign officer: ' +
                    err.message
                );

            } finally {

                submitButton.disabled = false;

            }

        };

    } catch (err) {

        console.error(err);

        alert(
            'Unable to load officers: ' +
            err.message
        );

    }

};


// =====================================================
// OFFICER UPDATE / REPORT
// =====================================================

window.officerUpdate = async function (id) {

    if (CURRENT_ROLE !== 'Officer') {
        alert('Only officers can perform this action.');
        return;
    }

    try {

        const complaint = await api(
            'complaint&id=' + encodeURIComponent(id)
        );

        const statuses = [
            'Pending',
            'Under Review',
            'Scheduled for Hearing',
            'Under Mediation',
            'Resolved',
            'Dismissed'
        ];

       const modalElement = modal(`

    <div class="mh">
        <div>
            <h2>Officer Update / Report</h2>
            <small>
                ${esc(complaint.tracking_code)}
                — ${esc(complaint.title)}
            </small>
        </div>

        <button
            type="button"
            class="btn"
            onclick="closeModal()"
        >
            Close
        </button>
    </div>

    <form
        id="officerUpdateForm"
        class="complaint-edit"
    >

        <!-- COMPLAINT UPDATE -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Complaint Update
            </h3>

            <div class="edit-section-body">

                <div class="grid">

                    <label>
                        Current Status

                        <input
                            value="${esc(complaint.status)}"
                            readonly
                        >
                    </label>

                    <label>
                        Proposed Status

                        <select id="officerStatus" required>

                            ${statuses.map(status => `
                                <option
                                    value="${esc(status)}"
                                    ${status === complaint.status
                                        ? 'selected' : ''}
                                >
                                    ${esc(status)}
                                </option>
                            `).join('')}

                        </select>
                    </label>

                    <div
                        id="officerHearingField"
                        class="edit-full"
                        hidden
                    >

                        <label>
                            Hearing Date & Time

                            <input
                                type="datetime-local"
                                id="officerHearingDate"
                            >
                        </label>

                    </div>

                    <div
                        id="officerSettlementField"
                        class="edit-full"
                        hidden
                    >

                        <label>
                            Settlement / Mediation Date & Time

                            <input
                                type="datetime-local"
                                id="officerSettlementDate"
                            >
                        </label>

                    </div>

                    <label class="edit-full">
                        Remarks / Reason for Update

                        <textarea
                            id="officerRemarks"
                            rows="3"
                            required
                            placeholder="Enter remarks or reason for the update"
                        ></textarea>

                    </label>

                </div>

            </div>

        </section>


        <!-- OFFICER REPORT -->

        <section class="edit-section">

            <h3 class="edit-section-title">
                Officer Report
            </h3>

            <div class="edit-section-body">

                <div class="grid">

                    <label class="edit-full">
                        Report Title

                        <input
                            id="officerReportTitle"
                            placeholder="Enter report title"
                        >
                    </label>

                    <label class="edit-full">
                        Report Details

                        <textarea
                            id="officerReportDetails"
                            rows="4"
                            placeholder="Describe the findings or actions taken"
                        ></textarea>

                    </label>

                    <label class="edit-full">
                        Recommendation

                        <textarea
                            id="officerRecommendation"
                            rows="3"
                            placeholder="Enter your recommendation"
                        ></textarea>

                    </label>

                </div>

            </div>

        </section>


        <!-- APPROVAL NOTICE -->

        <p
            id="officerApprovalNotice"
            class="edit-notice"
        ></p>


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
                id="officerSubmitButton"
            >
                Submit Update
            </button>

        </div>

    </form>

`);

        const form = modalElement.querySelector(
            '#officerUpdateForm'
        );

        const status = form.querySelector(
            '#officerStatus'
        );

        const hearingField = form.querySelector(
            '#officerHearingField'
        );

        const settlementField = form.querySelector(
            '#officerSettlementField'
        );

        const hearingDate = form.querySelector(
            '#officerHearingDate'
        );

        const settlementDate = form.querySelector(
            '#officerSettlementDate'
        );

        const reportTitle = form.querySelector(
            '#officerReportTitle'
        );

        const reportDetails = form.querySelector(
            '#officerReportDetails'
        );

        const recommendation = form.querySelector(
            '#officerRecommendation'
        );

        const notice = form.querySelector(
            '#officerApprovalNotice'
        );

        const submitButton = form.querySelector(
            '#officerSubmitButton'
        );

        // Set minimum scheduling date to today.

        const now = new Date();

        now.setMinutes(
            now.getMinutes() - now.getTimezoneOffset()
        );

        const today =
            now.toISOString().slice(0, 10) + 'T00:00';

        hearingDate.min = today;
        settlementDate.min = today;


        // Show scheduling fields only when needed.

        function refreshFields() {

            const needsHearing =
                status.value === 'Scheduled for Hearing';

            const needsSettlement =
                status.value === 'Under Mediation';

            hearingField.hidden = !needsHearing;
            settlementField.hidden = !needsSettlement;

            hearingDate.required = needsHearing;
            settlementDate.required = needsSettlement;

            hearingDate.disabled = !needsHearing;
            settlementDate.disabled = !needsSettlement;

            const directUpdate =
                complaint.status === 'Pending' &&
                status.value === 'Under Review';

            notice.textContent = directUpdate

                ? 'This status update will be applied immediately.'

                : 'This update requires Administrator approval.';

            submitButton.textContent = directUpdate

                ? 'Save Update'

                : 'Send Approval Request';

        }

        status.addEventListener(
            'change',
            refreshFields
        );

        refreshFields();


        // Submit using the existing backend.

        form.addEventListener(
            'submit',
            async function (event) {

                event.preventDefault();

                const title =
                    reportTitle.value.trim();

                const details =
                    reportDetails.value.trim();

                const recommendedAction =
                    recommendation.value.trim();

                if (
                    (title || details || recommendedAction)
                    &&
                    (!title || !details)
                ) {
                    alert(
                        'Please provide both report title and report details.'
                    );
                    return;
                }

                const payload = {

                    complaint_id: id,

                    status: status.value,

                    remarks: form.querySelector(
                        '#officerRemarks'
                    ).value.trim(),

                    ...(hearingDate.disabled
    ? {}
    : { hearing_date: hearingDate.value }),

...(settlementDate.disabled
    ? {}
    : { settlement_date: settlementDate.value }),

                    report_title: title,

                    report_details: details,

                    recommendation: recommendedAction

                };

                submitButton.disabled = true;

                try {

                    const result = await api(
                        'officer_update',
                        {
                            method: 'POST',

                            headers: {
                                'Content-Type':
                                    'application/json'
                            },

                            body: JSON.stringify(payload)
                        }
                    );

                    alert(

                        result.approval_required

                            ? 'Update request sent to the Administrator.'

                            : 'Complaint updated successfully.'

                    );

                    closeModal();

                    await viewComplaint(id);

                } catch (err) {

                    console.error(err);

                    alert(
                        'Unable to submit update: ' +
                        err.message
                    );

                } finally {

                    submitButton.disabled = false;

                }

            }
        );

    } catch (err) {

        console.error(err);

        alert(
            'Unable to open officer update: ' +
            err.message
        );

    }

};