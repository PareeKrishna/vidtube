# VidTube Backend 🎬

A YouTube-style backend API built with **Node.js, Express, MongoDB, and Cloudinary**.  
Right now it includes **user authentication** and a fully working **likes system for videos**, tested via Postman.

---

## 🚀 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose
- **Auth:** JWT (access + refresh tokens), HTTP-only cookies
- **File Uploads:** Multer (local temp) + Cloudinary
- **Others:**
  - bcrypt for password hashing
  - Cors, cookie-parser
  - Mongoose aggregate paginate for scalable queries

---

## ✅ Features Implemented So Far

### 1. Healthcheck

- **Route:** `GET /api/v1/healthcheck`
- Returns a simple JSON response to verify that the API is up and running.

---

### 2. User Authentication & Profile

**Routes (from `/api/v1/users`):**

- `POST /register`  
  - Registers a new user.
  - Accepts:
    - `fullname`, `email`, `username`, `password`
    - `avatar` (required, file)
    - `coverImage` (optional, file)
  - Uploads images to **Cloudinary**.
  - Password is hashed using **bcrypt**.
  - Stores a `refreshToken` field on the user.

- `POST /login`  
  - Login using **email + password** or **username + password**.
  - Returns:
    - `user` (without password/refreshToken)
    - `accessToken`, `refreshToken`
  - Also sets these as **HTTP-only cookies**.

- `POST /logout` *(protected)*  
  - Clears the stored `refreshToken` in DB.
  - Clears `accessToken` and `refreshToken` cookies.

- `POST /refresh-token`  
  - Uses the refresh token (from cookie or body).
  - Verifies it and issues:
    - new `accessToken`
    - new `refreshToken`

- `POST /change-password` *(protected)*  
  - Requires `oldPassword` and `newPassword`.
  - Verifies old password, then sets new one.

- `GET /current-user` *(protected)*  
  - Returns the currently logged-in user's data from `req.user`.

- `PATCH /update-account` *(protected)*  
  - Update `fullname` and `email`.

- `PATCH /avatar` *(protected)*  
  - Accepts a new `avatar` file.
  - Uploads to Cloudinary and updates user record.

- `PATCH /cover-image` *(protected)*  
  - Accepts a new `coverImage` file.
  - Uploads to Cloudinary and updates user record.

- `GET /c/:username` *(protected)*  
  - Channel profile info:
    - subscriber count
    - channels subscribed to
    - whether the current user is subscribed to this channel

- `GET /history` *(protected)*  
  - Returns the user's watch history with basic video + owner details.

---

### 3. Likes (Video Likes)

**Model:** `Like`  
- Fields:
  - `video` (ref: Video)
  - `comment` (ref: Comment) – for future use
  - `tweet` (ref: Tweet) – for future use
  - `likedBy` (ref: User)

**Routes (from `/api/v1/likes`) – all protected via JWT:**

- `POST /toggle/v/:videoId`  
  - Toggle like on a **video**.
  - If liked → removes like.  
  - If not liked → creates a like document.  
  - Response:
    - `{ liked: true }` or `{ liked: false }`.

- `GET /videos`  
  - Returns all videos liked by the current user.
  - Populates the video’s `owner` with:
    - `fullname`, `username`, `avatar`.

---

## 🗂 Project Structure (simplified)

```bash
src/
  app.js
  index.js
  constants.js
  db/
    index.js
  models/
    user.models.js
    video.models.js
    like.models.js
    comment.models.js
    playlist.models.js
    subscription.models.js
    tweet.models.js
  routes/
    healthcheck.routes.js
    user.routes.js
    like.routes.js
  controllers/
    healthcheck.controller.js
    user.controller.js
    like.controller.js
  middlewares/
    auth.middlewares.js
    error.middlewares.js
    multer.middlewares.js
  utils/
    ApiError.js
    ApiResponse.js
    asyncHandler.js
    cloudinary.js
