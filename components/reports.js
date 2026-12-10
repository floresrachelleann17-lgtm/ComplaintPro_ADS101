/* =========================================================
   REPORTS
   Complaint Analytics and Performance Overview
========================================================= */

window.reports = async function () {

    try {

        const x = await window.api('report');


        /* =====================================================
           GET DATA
        ===================================================== */

        const summary = x.summary || {};

        const statusData = x.status || [];

        const monthlyData = x.monthly || [];

        const complaints = x.complaints || [];


        /* =====================================================
           SUMMARY
        ===================================================== */

        const totalComplaints =
            Number(summary.total || 0);

        const resolvedCount =
            Number(summary.resolved || 0);

        const activeCount =
            Number(summary.active || 0);

        const resolutionRate =
            totalComplaints > 0
                ? (
                    resolvedCount /
                    totalComplaints *
                    100
                ).toFixed(1)
                : '0.0';


        /* =====================================================
           STATUS DATA
        ===================================================== */

        const statusColors = [
            '#2f80ed',
            '#f2994a',
            '#27ae60',
            '#9b51e0',
            '#f2c94c',
            '#eb5757'
        ];

        const statusTotal =
            statusData.reduce(
                function (sum, item) {

                    return (
                        sum +
                        Number(item.total || 0)
                    );

                },
                0
            );


        let currentDegree = 0;

        let statusSegments = [];


        statusData.forEach(
            function (item, index) {

                const value =
                    Number(item.total || 0);

                const degree =
                    statusTotal > 0
                        ? (
                            value /
                            statusTotal *
                            360
                        )
                        : 0;

                const start =
                    currentDegree;

                const end =
                    currentDegree +
                    degree;

                currentDegree = end;

                statusSegments.push(
                    statusColors[
                        index %
                        statusColors.length
                    ] +
                    ' ' +
                    start +
                    'deg ' +
                    end +
                    'deg'
                );

            }
        );


        let statusGradient =
            statusSegments.length > 0
                ? 'conic-gradient(' +
                  statusSegments.join(', ') +
                  ')'
                : 'conic-gradient(#e5e7eb 0deg 360deg)';


        /* =====================================================
           MONTHLY DATA
        ===================================================== */

        let maxMonthly = 1;

        monthlyData.forEach(
            function (item) {

                const value =
                    Number(item.total || 0);

                if (value > maxMonthly) {
                    maxMonthly = value;
                }

            }
        );


        /* =====================================================
           MONTHLY CHART HTML
        ===================================================== */

        let monthlyChartHTML = '';


        if (monthlyData.length > 0) {

            monthlyData.forEach(
                function (item) {

                    const value =
                        Number(item.total || 0);

                    let height =
                        value > 0
                            ? (
                                value /
                                maxMonthly *
                                100
                            )
                            : 3;

                    if (value > 0 && height < 8) {
                        height = 8;
                    }


                    monthlyChartHTML += `

                        <div class="month-column">

                            <span class="month-value">
                                ${value}
                            </span>

                            <div class="bar-area">

                                <div
                                    class="month-bar"
                                    style="height: ${height}%"
                                ></div>

                            </div>

                            <span class="month-label">
                                ${window.esc(
                                    item.label || ''
                                )}
                            </span>

                        </div>

                    `;

                }
            );

        } else {

            monthlyChartHTML = `

                <div class="report-no-data">
                    No monthly complaint data available.
                </div>

            `;

        }


        /* =====================================================
           STATUS LEGEND HTML
        ===================================================== */

        let statusLegendHTML = '';


        if (statusData.length > 0) {

            statusData.forEach(
                function (item, index) {

                    statusLegendHTML += `

                        <div class="legend-item">

                            <span
                                class="legend-dot"
                                style="
                                    background: ${
                                        statusColors[
                                            index %
                                            statusColors.length
                                        ]
                                    };
                                "
                            ></span>

                            <span class="legend-name">

                                ${window.esc(
                                    item.status || ''
                                )}

                            </span>

                            <strong>

                                ${Number(
                                    item.total || 0
                                )}

                            </strong>

                        </div>

                    `;

                }
            );

        } else {

            statusLegendHTML = `

                <div class="report-no-data">
                    No status data available.
                </div>

            `;

        }


        /* =====================================================
           COMPLAINT TABLE HTML
        ===================================================== */

        let complaintRowsHTML = '';


        if (complaints.length > 0) {

            complaints.forEach(
                function (c) {

                    const statusClass =
                        String(
                            c.status || ''
                        )
                            .toLowerCase()
                            .replace(
                                /[^a-z]+/g,
                                '-'
                            );


                    complaintRowsHTML += `

                        <tr>

                            <td>

                                <strong>
                                    ${window.esc(
                                        c.tracking_code || ''
                                    )}
                                </strong>

                            </td>


                            <td>

                                ${window.esc(
                                    c.category_name ||
                                    'Uncategorized'
                                )}

                            </td>


                            <td>

                                ${window.esc(
                                    c.resident_name || ''
                                )}

                            </td>


                            <td>

                                <span
                                    class="
                                        report-status
                                        ${statusClass}
                                    "
                                >

                                    ${window.esc(
                                        c.status || ''
                                    )}

                                </span>

                            </td>


                            <td>

                                ${window.esc(
                                    c.report_date || ''
                                )}

                            </td>

                        </tr>

                    `;

                }
            );

        } else {

            complaintRowsHTML = `

                <tr>

                    <td
                        colspan="5"
                        class="report-empty"
                    >

                        No complaint records found.

                    </td>

                </tr>

            `;

        }


        /* =====================================================
           REPORT PAGE
        ===================================================== */

        window.app.innerHTML = `

            <div class="reports-page">


                <!-- =================================================
                     PAGE TITLE
                ================================================= -->

                <div class="reports-heading">

                    <h2>
                        System Reports
                    </h2>

                    <p>
                        Complaint analytics and performance overview
                    </p>

                </div>


                <!-- =================================================
                     SUMMARY CARDS
                ================================================= -->

                <div class="report-summary">


                    <!-- TOTAL -->

                    <div class="
                        report-stat
                        report-blue
                    ">

                        <div class="report-stat-icon">
                            ↗
                        </div>

                        <div>

                            <span>
                                Total Complaints
                            </span>

                            <strong>
                                ${totalComplaints}
                            </strong>

                        </div>

                    </div>


                    <!-- RESOLVED -->

                    <div class="
                        report-stat
                        report-green
                    ">

                        <div class="report-stat-icon">
                            ✓
                        </div>

                        <div>

                            <span>
                                Resolved
                            </span>

                            <strong>
                                ${resolvedCount}
                            </strong>

                        </div>

                    </div>


                    <!-- ACTIVE -->

                    <div class="
                        report-stat
                        report-orange
                    ">

                        <div class="report-stat-icon">
                            ◷
                        </div>

                        <div>

                            <span>
                                Active Complaints
                            </span>

                            <strong>
                                ${activeCount}
                            </strong>

                        </div>

                    </div>


                    <!-- RESOLUTION RATE -->

                    <div class="
                        report-stat
                        report-yellow
                    ">

                        <div class="report-stat-icon">
                            ◎
                        </div>

                        <div>

                            <span>
                                Resolution Rate
                            </span>

                            <strong>
                                ${resolutionRate}%
                            </strong>

                        </div>

                    </div>


                </div>


                <!-- =================================================
                     CHARTS
                ================================================= -->

                <div class="reports-grid">


                    <!-- MONTHLY COMPLAINT VOLUME -->

                    <div class="report-panel">

                        <div class="report-panel-header">

                            <div>

                                <h3>
                                    Monthly Complaint Volume
                                </h3>

                                <p>
                                    Complaint records over the past 6 months
                                </p>

                            </div>

                        </div>


                        <div class="monthly-chart">

                            ${monthlyChartHTML}

                        </div>

                    </div>


                    <!-- COMPLAINTS BY STATUS -->

                    <div class="
                        report-panel
                        status-panel
                    ">

                        <div class="report-panel-header">

                            <div>

                                <h3>
                                    Complaints by Status
                                </h3>

                                <p>
                                    Current complaint distribution
                                </p>

                            </div>

                        </div>


                        <div class="status-chart-area">


                            <div
                                class="status-donut"
                                style="
                                    background:
                                    ${statusGradient};
                                "
                            >

                                <div class="donut-center">

                                    <strong>
                                        ${statusTotal}
                                    </strong>

                                    <span>
                                        Total
                                    </span>

                                </div>

                            </div>


                            <div class="status-legend">

                                ${statusLegendHTML}

                            </div>


                        </div>

                    </div>


                </div>


                <!-- =================================================
                     DETAILED COMPLAINT LIST
                ================================================= -->

                <div class="
                    report-panel
                    complaint-list-panel
                ">


                    <div class="
                        report-panel-header
                        list-header
                    ">

                        <div>

                            <h3>
                                Detailed Complaint List
                            </h3>

                            <p>
                                Complete complaint records
                            </p>

                        </div>


                        <div class="report-search">

                            <span>
                                ⌕
                            </span>

                            <input
                                type="text"
                                id="reportComplaintSearch"
                                placeholder="Search complaints..."
                            >

                        </div>


                    </div>


                    <div class="tablewrap">

                        <table
                            class="reports-table"
                            id="reportsComplaintTable"
                        >

                            <thead>

                                <tr>

                                    <th>
                                        Tracking Code
                                    </th>

                                    <th>
                                        Complaint Type
                                    </th>

                                    <th>
                                        Resident Name
                                    </th>

                                    <th>
                                        Status
                                    </th>

                                    <th>
                                        Date / Time
                                    </th>

                                </tr>

                            </thead>


                            <tbody>

                                ${complaintRowsHTML}

                            </tbody>

                        </table>

                    </div>


                </div>


            </div>

        `;


        /* =====================================================
           SEARCH
        ===================================================== */

        const search =
            document.querySelector(
                '#reportComplaintSearch'
            );

        const table =
            document.querySelector(
                '#reportsComplaintTable'
            );


        if (search && table) {

            search.addEventListener(
                'input',
                function () {

                    const keyword =
                        search.value
                            .toLowerCase()
                            .trim();


                    const rows =
                        table.querySelectorAll(
                            'tbody tr'
                        );


                    rows.forEach(
                        function (row) {

                            const text =
                                row.textContent
                                    .toLowerCase();


                            row.style.display =
                                text.includes(keyword)
                                    ? ''
                                    : 'none';

                        }
                    );

                }
            );

        }


    } catch (error) {

        console.error(
            'Unable to load reports:',
            error
        );


        window.app.innerHTML = `

            <div class="card center">

                <h2>
                    Unable to Load Reports
                </h2>

                <p>
                    ${window.esc(
                        error.message ||
                        'An unexpected error occurred.'
                    )}
                </p>

            </div>

        `;

    }

};