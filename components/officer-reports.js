window.renderOfficerReports = async function () {

    app.innerHTML = `
        <div class="card">

            <h2>My Reports</h2>

            <p>
                Officer reports submitted for your assigned complaints
                will appear here.
            </p>

            <div class="center">
                Loading reports...
            </div>

        </div>
    `;

};