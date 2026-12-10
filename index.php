<?php require_once __DIR__.'/auth.php';require_login();$u=user()
;?>
<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ComplaintPro</title>
<link rel="icon" type="image/jpeg" href="images/logo.jpg?v=10">
<link rel="shortcut icon" type="image/jpeg" href="images/logo.jpg?v=10">
<link rel="stylesheet" href="assets/app.css?v=6">
</head>
<body>
    <aside class="sidebar">
        <div class="brand">
            <img src="images/logo.jpg">
            <b>Complaint<span>Pro</span>
        </b>
    </div>
   <nav>

    <!-- =====================================================
         DASHBOARD
    ====================================================== -->

    <button data-page="dashboard">
        Dashboard
    </button>


    <!-- =====================================================
         ADMIN
    ====================================================== -->

    <?php if ($u['role_name'] === 'Admin'): ?>

        <button data-page="complaints">
            Complaints & Residents
        </button>

        <button data-page="requests">
            Approval Requests
        </button>

        <button data-page="users">
            Users
        </button>

        <button data-page="audit">
            Audit Trail
        </button>

        <button data-page="reports">
            Reports
        </button>

        


    <!-- =====================================================
         SECRETARY
    ====================================================== -->

    <?php elseif ($u['role_name'] === 'Secretary'): ?>

        <button data-page="complaints">
            Complaints & Residents
        </button>

        <button data-page="requests">
            Approval Requests
        </button>


    <!-- =====================================================
         OFFICER
    ====================================================== -->

    <?php elseif ($u['role_name'] === 'Officer'): ?>


    <button data-page="complaints">
        My Complaints
    </button>

<?php endif; ?>




    <!-- =====================================================
         PROFILE
    ====================================================== -->

   <button data-page="profile">
    Profile
</button>

<button
    type="button"
    class="logout-btn"
    onclick="window.location.href='login/logout.php'">
    Logout
</button>

</nav>
    </aside><main><header><div><h1 id="title">Dashboard</h1><small>
        <?=h($u['full_name'])?> · <?=h($u['role_name'])?></small></div>
        <button id="bell" title="Notifications">🔔</button></header>
        <section id="app"></section></main><div id="modal"></div>
        
<script>
window.CURRENT_ROLE = <?=json_encode($u['role_name'])?>;
</script>

<script src="components/dashboard.js?v=7"></script>
<script src="components/complaints.js?v=1"></script>
<script src="components/complaint-form.js?v=3"></script>
<script src="components/complaint-view.js?v=1"></script>
<script src="components/complaint-update.js?v=3"></script>
<script src="components/approval-requests.js?v=8"></script>
<script src="components/officer-reports.js"></script>
<script src="components/officer-actions.js?v=3"></script>
<script src="components/user-actions.js?v=10"></script>
<script src="components/profile-actions.js"></script>
<script src="components/audit.js?v=5"></script>
<script src="components/reports.js?v=2"></script>


<script src="assets/app.js?v=12"></script>



