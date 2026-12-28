# 📝 Micro Blogging Platform

A **Micro Blogging Platform** built with the **MERN (MongoDB, Express, React, Node.js)** stack. Users can create and share short posts, interact with others' content, and manage their profiles. The platform features **Role-Based Access Control (RBAC)**, providing different levels of access for **Admins**, **Moderators**, and **Users**.

## 🌟 Features

### 👥 User Registration & Authentication
- **Sign Up**: Create an account with email and password, with secure password storage.
- **Login & Logout**: Log in to access the platform and manage sessions smoothly.
- **Forgot Password**: Get a link by email to choose a new password. It works once, for 1 hour.
- **Roles**: Users are assigned roles—**User**, **Moderator**, or **Admin**.

### 🔐 Role-Based Access Control (RBAC)
- **Admin**: 
  - Full control, including user management (promote/demote roles, delete accounts).
  - Can manage all posts and comments.
- **Moderator**: 
  - Can edit or delete any posts or comments.
- **User**: 
  - Can create, edit, delete their own posts.
  - Can like, comment, and follow users.

### 🧑‍💼 User Profile
- **Profile Management**: Create or update profiles with username, bio, and profile picture.
- **View Profiles**: View your own or other users’ profiles and posts. Names and pictures link to them.

### ✍️ Posting & Interaction
- **Create Posts**: Post short text-based content with optional media (images/videos).
- **Edit/Delete Posts**: Modify or remove your posts; Admins and Moderators can manage all posts.
- **Engage**: Like and comment on posts, with like/comment counters displayed.
- **Share**: Every post has its own page and a button that copies the link.
- **Save**: Bookmark posts to find them on the Saved Posts page. Only you can see them.

### 👥 Follow System
- **Following**: Follow users to see their posts in your feed.
- **Followers**: View who follows you and whom you follow.

### 🖥️ Additional Features
- **Dark Mode**: Follows your device until you choose light or dark yourself.
- **Responsive Design**: Optimized for mobile, tablet, and desktop.
- **Security**: Includes data encryption, secure authentication, and protection against vulnerabilities (e.g., XSS, CSRF).
- **Data Management**: MongoDB efficiently handles data storage for users, posts, and comments.

## 🚀 Running it locally

You need Node.js 22.13 or newer and MongoDB running on port 27017.

```bash
cd Backend
npm install
cp .env.example .env     # then fill in JWT_SECRET, see the comments in the file
npm run dev              # API on http://localhost:4999

cd ../Frontend           # in a second terminal
npm install
npm start                # app on http://localhost:3000
```

New accounts have to confirm their email address. Without a mail server, the email with the link is **printed in the backend terminal**. Set `EMAIL_VERIFICATION=off` in `Backend/.env` to skip this step. Links for a forgotten password are printed there too. The first account becomes the admin.

Run the tests with `npm test` in either folder. The backend tests need MongoDB and use their own databases, which are deleted afterwards.

## 🌍 Deploying

The API refuses to start in production until the required settings are there. All of them are explained in [Backend/.env.example](Backend/.env.example).

| Setting | Value |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | A new random value, not the one used locally |
| `MONGO_URL` | Address of the database, with a username and password |
| `CORS_ORIGINS` | Address of the frontend, for example `https://blog.example.com` |
| `SMTP_URL`, `MAIL_FROM` | Mail server for confirmation and password reset emails |
| `TRUST_PROXY` | `1` when the API runs behind one proxy such as nginx |

- Serve both the frontend and the API over **HTTPS**: the login cookie is not sent otherwise.
- Host them on the **same site**, for example `blog.example.com` and `api.example.com`, or both on one address. Browsers don't send the login cookie between unrelated domains.
- Build the frontend with `VITE_API_URL` set to the address of the API, for example `VITE_API_URL=https://api.example.com npm run build`, and serve `Frontend/build`. Unknown paths must answer with `index.html`.

## 📧 Contact
For inquiries, reach out to **Neelameghashyam Raya** at [rayaneelameghashyam@gmail.com](mailto:rayaneelameghashyam@gmail.com).
