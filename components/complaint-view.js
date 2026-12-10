
window.viewComplaint = async function (id) {

    try {

        const complaint = await api(
            'complaint&id=' + encodeURIComponent(id)
        );

        const isAdmin = CURRENT_ROLE === 'Admin';
        const isSecretary = CURRENT_ROLE === 'Secretary';
        const isOfficer = CURRENT_ROLE === 'Officer';

        let actions = '';

        // ADMIN ACTIONS

        if (isAdmin) {

            actions += button(
                'Update',
                `updateComplaint(${id})`,
                'btn'
            );

            actions += button(
                'Assign Officer',
                `assignOfficer(${id})`,
                'btn'
            );

            actions += button(
                'Approval Requests',
                `load('requests')`,
                'btn'
            );

        }

        // SECRETARY ACTIONS

        if (isSecretary) {

            actions += button(
                'Update',
                `updateComplaint(${id})`,
                'btn'
            );

        }

        // OFFICER ACTIONS

        if (isOfficer) {

            actions += button(
                'Officer Update / Report',
                `officerUpdate(${id})`,
                'btn'
            );

        }

        // HANDLE ARRAYS

        const timeline = Array.isArray(complaint.timeline)
            ? complaint.timeline : [];

        const reports = Array.isArray(complaint.reports)
            ? complaint.reports : [];

        const assignments = Array.isArray(complaint.assignments)
            ? complaint.assignments : [];

        // READ-ONLY INFORMATION FIELD

        const field = (label, value) => `

            <div class="view-field">

                <span class="view-label">
                    ${esc(label)}
                </span>

                <div class="view-value">
                    ${esc(value || 'Not specified')}
                </div>

            </div>

        `;

        // FORMAT DATE AND TIME

        const formatDate = value => {

            if (!value) return 'Not scheduled';

            const date = new Date(
                String(value).replace(' ', 'T')
            );

            if (isNaN(date.getTime())) {
                return String(value);
            }

            return date.toLocaleString('en-PH', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            });

        };

        // DISPLAY COMPLAINT MODAL

        modal(`

            <div class="mh">

                <div>

                    <h2>View Complaint</h2>

                    <small>
                        Complaint details and case activity
                    </small>

                </div>

                <button
                    type="button"
                    data-close-modal
                    aria-label="Close"
                >
                    ×
                </button>

            </div>

            <div class="complaint-view">

                <!-- COMPLAINT INFORMATION -->

                <section class="view-section">

                    <h3>Complaint Information</h3>

                    <div class="view-section-body">

                        <div class="grid">

                            ${field(
                                'Complaint Title',
                                complaint.title
                            )}

                            ${field(
                                'Tracking Code',
                                complaint.tracking_code
                            )}

                            ${field(
                                'Category',
                                complaint.category_name
                            )}

                            ${field(
                                'Status',
                                complaint.status
                            )}

                            ${field(
                                'Assigned Officer',
                                complaint.officer_name ||
                                'Unassigned'
                            )}

                        </div>

                        <div class="view-description">

                            ${field(
                                'Description',
                                complaint.description
                            )}

                        </div>

                    </div>

                </section>

                <!-- COMPLAINANT INFORMATION -->

                <section class="view-section">

                    <h3>Complainant Information</h3>

                    <div class="view-section-body">

                        <div class="grid">

                            ${field(
                                'Full Name',
                                complaint.resident_name
                            )}

                            ${field(
                                'Contact Number',
                                complaint.resident_contact
                            )}

                        </div>

                        ${field(
                            'Address',
                            complaint.resident_address
                        )}

                    </div>

                </section>

                <!-- RESPONDENT INFORMATION -->

                ${Number(complaint.has_respondent) ? `

                    <section class="view-section">

                        <h3>Respondent Information</h3>

                        <div class="view-section-body">

                            <div class="grid">

                                ${field(
                                    'Full Name',
                                    complaint.respondent_name
                                )}

                                ${field(
                                    'Contact Number',
                                    complaint.respondent_contact_no
                                )}

                            </div>

                            ${field(
                                'Address',
                                complaint.respondent_address
                            )}

                        </div>

                    </section>

                ` : ''}

                <!-- HEARING AND MEDIATION -->

                <section class="view-section">

                    <h3>Hearing & Mediation</h3>

                    <div class="view-section-body">

                        <div class="grid">

                            ${field(
                                'Hearing Schedule',
                                formatDate(
                                    complaint.hearing_date
                                )
                            )}

                            ${field(
                                'Amicable Settlement / Mediation',
                                formatDate(
                                    complaint.settlement_date
                                )
                            )}

                        </div>

                    </div>

                </section>

                <!-- ASSIGNMENT HISTORY -->

                <details class="view-section view-collapse">

                    <summary>

                        Assignment History
                        (${assignments.length})

                    </summary>

                    <div class="view-section-body">

                        ${assignments.length

                            ? assignments.map(item => `

                                <div class="view-history-item">

                                    <div class="view-entry-heading">

                                        <strong>
                                            ${esc(item.officer_name)}
                                        </strong>

                                        ${Number(item.active)

                                            ? `<span class="view-current">
                                                Current
                                               </span>`

                                            : ''

                                        }

                                    </div>

                                    <small>
                                        ${esc(
                                            formatDate(item.assigned_at)
                                        )}
                                    </small>

                                </div>

                            `).join('')

                            : `<p class="view-empty">
                                No assignment history.
                               </p>`

                        }

                    </div>

                </details>

                <!-- COMPLAINT TIMELINE -->

                <details class="view-section view-collapse">

                    <summary>

                        Complaint Timeline
                        (${timeline.length})

                    </summary>

                    <div class="view-section-body">

                        ${timeline.length

                            ? timeline.map(item => `

                                <div class="view-history-item">

                                    <div class="view-entry-heading">

                                        <strong>
                                            ${esc(item.status)}
                                        </strong>

                                        <small>
                                            ${esc(
                                                formatDate(item.changed_at)
                                            )}
                                        </small>

                                    </div>

                                    <div class="view-entry-text">
                                        ${esc(
                                            item.remarks ||
                                            'No remarks.'
                                        )}
                                    </div>

                                </div>

                            `).join('')

                            : `<p class="view-empty">
                                No timeline entries.
                               </p>`

                        }

                    </div>

                </details>

                <!-- OFFICER REPORTS -->

                <details class="view-section view-collapse">

                    <summary>

                        Officer Reports
                        (${reports.length})

                    </summary>

                    <div class="view-section-body">

                        ${reports.length

                            ? reports.map(report => `

                                <div class="view-history-item">

                                    <strong>
                                        ${esc(report.report_title)}
                                    </strong>

                                    <div class="view-report-meta">

                                        ${esc(
                                            report.full_name ||
                                            'Officer'
                                        )}

                                        ·

                                        ${esc(
                                            formatDate(report.created_at)
                                        )}

                                    </div>

                                    ${field(
                                        'Report Details',
                                        report.report_details
                                    )}

                                    ${report.recommendation

                                        ? field(
                                            'Recommendation',
                                            report.recommendation
                                        )

                                        : ''

                                    }

                                </div>

                            `).join('')

                            : `<p class="view-empty">
                                No officer reports yet.
                               </p>`

                        }

                    </div>

                </details>

                <!-- ACTION BUTTONS -->

                ${actions ? `

                    <div class="complaint-actions view-footer">

                        ${actions}

                    </div>

                ` : ''}

            </div>

        `);

    } catch (err) {

        console.error(err);

        alert(
            'Unable to open this complaint: ' +
            err.message
        );

    }

};
