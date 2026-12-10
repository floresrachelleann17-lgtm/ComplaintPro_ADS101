/* =========================================================
   PROFILE
========================================================= */

window.profile = async function () {

    let x = await api('profile');

    let u = x.user;

    app.innerHTML = `

        <div class="split">

            <div class="card">

                <h2>
                    Profile
                </h2>

                <form id="pf">

                    <label>
                        Full Name

                        <input
                            name="full_name"
                            value="${esc(
                                u.full_name
                            )}"
                        >
                    </label>


                    <label>
                        Username

                        <input
                            value="${esc(
                                u.username
                            )}"
                            disabled
                        >
                    </label>


                    <label>
                        Role

                        <input
                            value="${esc(
                                u.role_name
                            )}"
                            disabled
                        >
                    </label>


                    <label>
                        Email

                        <input
                            name="email"
                            value="${esc(
                                u.email || ''
                            )}"
                        >
                    </label>


                    <label>
                        Contact

                        <input
                            name="contact_no"
                            value="${esc(
                                u.contact_no || ''
                            )}"
                        >
                    </label>


                    <label>
                        Address

                        <textarea
                            name="address"
                        >${esc(
                            u.address || ''
                        )}</textarea>
                    </label>


                    <p>

                        ${button(
                            'Save Profile',
                            ''
                        )}

                    </p>

                </form>

            </div>


            <div class="card">

                <h2>
                    Change Password
                </h2>


                <form id="pwf">

                    <label>

                        Current Password

                        <div class="pw">

                            <input
                                id="cp"
                                type="password"
                                name="current_password"
                                required
                            >

                            <button
                                type="button"
                                onclick="cp.type=cp.type==='password'?'text':'password'"
                            >
                                Show
                            </button>

                        </div>

                    </label>


                    <label>

                        New Password

                        <div class="pw">

                            <input
                                id="np"
                                type="password"
                                name="new_password"
                                required
                            >

                            <button
                                type="button"
                                onclick="np.type=np.type==='password'?'text':'password'"
                            >
                                Show
                            </button>

                        </div>

                    </label>


                    <p>

                        ${button(
                            'Change Password',
                            ''
                        )}

                    </p>

                </form>

            </div>

        </div>

    `;


    /* ---------------------------------------------------------
       UPDATE PROFILE
    --------------------------------------------------------- */

    document.querySelector(
        '#pf'
    ).onsubmit = async e => {

        e.preventDefault();

        try {

            await api(
                'update_profile',
                {

                    method: 'POST',

                    headers: {
                        'Content-Type':
                            'application/json'
                    },

                    body: JSON.stringify(
                        Object.fromEntries(
                            new FormData(
                                e.target
                            )
                        )
                    )

                }
            );


            alert(
                'Profile saved'
            );

        } catch (error) {

            console.error(
                'Unable to update profile:',
                error
            );

            alert(
                error.message ||
                'Unable to update profile.'
            );

        }

    };


    /* ---------------------------------------------------------
       CHANGE PASSWORD
    --------------------------------------------------------- */

    document.querySelector(
        '#pwf'
    ).onsubmit = async e => {

        e.preventDefault();

        try {

            await api(
                'change_password',
                {

                    method: 'POST',

                    headers: {
                        'Content-Type':
                            'application/json'
                    },

                    body: JSON.stringify(
                        Object.fromEntries(
                            new FormData(
                                e.target
                            )
                        )
                    )

                }
            );


            alert(
                'Password changed'
            );


            e.target.reset();

        } catch (error) {

            console.error(
                'Unable to change password:',
                error
            );

            alert(
                error.message ||
                'Unable to change password.'
            );

        }

    };

};