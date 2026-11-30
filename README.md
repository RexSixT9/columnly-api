<div align="center">

<h3>Columnly API</h3>

<p>The REST backend for <a href="https://github.com/RexSixT9/columnly-frontend">Columnly</a> — a full-stack<br>
blogging platform with articles, comments, likes, media uploads and moderation.</p>

[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?logo=mongodb&logoColor=white)](https://mongoosejs.com)
[![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white)](https://jwt.io)
[![Cloudinary](https://img.shields.io/badge/Media-Cloudinary-3448C5?logo=cloudinary&logoColor=white)](https://cloudinary.com)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

</div>

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Security notes](#security-notes)
- [API conventions](#api-conventions)
- [Endpoints](#endpoints)
- [Data models](#data-models)
- [Request examples](#request-examples)
- [Available scripts](#available-scripts)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

## Overview

This service exposes a versioned JSON API at `/api/v1` for the Columnly frontend. It
handles authentication, user profiles, blog articles and their banners, comments and
likes, with MongoDB as the data store and Cloudinary for image hosting.

```mermaid
flowchart LR
  C([Web client]) -->|"HTTPS + JSON"| M["Express middleware"]
  M --> H[Helmet]
  H --> R[Rate limit]
  R --> X[CORS + cookies]
  X --> P[Routes /api/v1]
  P --> A[Authentication and role checks]
  A --> V[Validation]
  V --> Ctl[Controllers]
  Ctl --> DB[(MongoDB)]
  Ctl --> CL[(Cloudinary)]
  Ctl --> L[Winston logs]
```

Request lifecycle:

1. **CORS** validates the origin and allows credentials.
2. **Body and cookie parsers** read JSON, URL-encoded forms and the refresh cookie.
3. **Compression and Helmet** shrink responses and set secure headers.
4. **Rate limiting** protects the API from abuse: a global 60/min backstop, plus stricter limits on auth and upload routes.
5. **Authentication and authorization** verify the access token and role.
6. **Validation** checks params, query strings and bodies before the controller runs.
7. **Controllers** read or write MongoDB, and upload banners to Cloudinary when needed.

## Features

- JWT access tokens with refresh tokens stored in `httpOnly` cookies (`sameSite: none` in production for cross-site clients, `strict` locally)
- Refresh-token persistence and revocation in MongoDB (tokens stored as SHA-256 hashes)
- Refresh-token rotation with reuse detection (reuse revokes all of that user's sessions)
- Password hashing with bcrypt (cost factor 12)
- Role-based access control for `user` and `admin`; roles assigned from an allow-list, never from the request body
- Security audit logging for auth events and admin actions
- Admin registration requires a single-use invitation
- Full blog CRUD with unique, URI-safe slugs
- Cloudinary banner uploads with a 2 MB limit and image replacement on update
- HTML sanitization for article and comment content using DOMPurify
- Comment creation, listing and deletion with per-blog comment counts
- Blog likes and unlikes with duplicate protection
- Pagination with `limit` and `offset`
- Input validation with Zod and express-validator
- Structured logging with Winston and environment-based log levels
- Graceful shutdown on `SIGINT` and `SIGTERM`

## Tech stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js, TypeScript (CommonJS output) |
| Framework | Express 5 |
| Database | MongoDB, Mongoose 9 |
| Auth | jsonwebtoken, bcrypt, cookie-parser |
| Validation | Zod, express-validator |
| Uploads | Multer, Cloudinary |
| Security | Helmet, CORS, express-rate-limit |
| Performance | compression |
| Logging | Winston |
| Dev tooling | nodemon, ts-node, tsc-alias, Prettier, PM2 |

## Project structure

```text
columnly-api/
├── src/
│   ├── config/
│   │   └── index.ts             # Environment configuration
│   ├── controllers/
│   │   └── v1/
│   │       ├── auth/            # register, login, refresh-token, logout, logout-all
│   │       ├── blog/            # create, read, update, delete, by user, by slug
│   │       ├── comments/        # create, list, list by blog, delete
│   │       ├── like/            # like and unlike a blog
│   │       └── user/            # current user, profile update, admin user management
│   ├── lib/
│   │   ├── cloudinary.ts        # Upload helper
│   │   ├── jwt.ts               # Token signing and verification
│   │   ├── mongoose.ts          # Database connection and shutdown
│   │   ├── rate_limit.ts        # Express rate limiter
│   │   └── winston.ts           # Logger
│   ├── middlewares/
│   │   ├── authenticate.ts      # Bearer token verification
│   │   ├── authorize.ts         # Role checks
│   │   ├── uploadBlogBanner.ts  # Multer buffer to Cloudinary
│   │   ├── validationError.ts
│   │   └── validationErrorHandler.ts
│   ├── models/
│   │   ├── user.ts
│   │   ├── blog.ts
│   │   ├── comment.ts
│   │   ├── like.ts
│   │   └── tokens.ts
│   ├── routes/
│   │   └── v1/
│   │       ├── index.ts         # Mounts all v1 routers
│   │       ├── auth.ts
│   │       ├── blog.ts
│   │       ├── comments.ts
│   │       ├── like.ts
│   │       └── user.ts
│   ├── types/
│   │   └── express.d.ts         # Adds `req.userId`
│   ├── utils/
│   │   └── index.ts             # genSlug and genUsername
│   ├── validators/
│   │   ├── auth.ts
│   │   ├── blog.ts
│   │   ├── comment.ts
│   │   └── user.ts
│   ├── application.ts           # Express app (middleware, routes, errors)
│   └── bootstrap.ts             # Long-running bootstrap (connect + listen)
├── dist/                        # Compiled output (generated)
├── nodemon.json
├── tsconfig.json
└── package.json
```

## Getting started

### Prerequisites

- **Node.js 20 LTS** or newer and npm
- **MongoDB** — local or [MongoDB Atlas](https://www.mongodb.com/atlas)
- **Cloudinary** account with cloud name, API key and API secret
- Optional: `pm2` for production process management

### 1. Install

```bash
git clone https://github.com/RexSixT9/columnly-api.git
cd columnly-api
npm install
```

### 2. Configure

```bash
cp .env.example .env      # Windows: Copy-Item .env.example .env
```

Generate strong JWT secrets, for example:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Use a different secret for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Both must be at
least 32 characters; the API refuses to start when required environment variables are
missing or invalid.

### 3. Run

```bash
npm run dev
```

The server starts on `http://localhost:3000` (or the `PORT` you configured) after the
MongoDB connection succeeds. Verify it:

```bash
curl http://localhost:3000/api/v1
curl http://localhost:3000/health
```

```json
{
  "message": "Welcome to the API!",
  "status": "OK",
  "version": "1.0.0",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

### 4. Create an admin

1. Issue a single-use invite for the email:
   `npm run create:admin-invite -- admin@example.com`.
2. Copy the invite token printed once by that command (only its hash is stored).
3. Register with that email, `role: "admin"` and `inviteToken: "<token>"`.

The invite is consumed on successful registration and expires after seven days.
A request without a valid invite can only create a `user` account; it cannot grant
the `admin` role.

### 5. Connect the frontend

Run the [Columnly web client](https://github.com/RexSixT9/columnly-frontend) and point
`VITE_API_BASE_URL` at `http://localhost:3000/api/v1`.

## Environment variables

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `PORT` | No | `3000` | Port the HTTP server listens on. |
| `NODE_ENV` | **Yes** | — | `development`, `production` or `test`. |
| `WHITE_LISTED_ORIGINS` | No | `http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000` | Comma-separated list of origins allowed by CORS. Add your deployed frontend origin before shipping to production. |
| `TRUST_PROXY` | No | `1` hop in production, `false` otherwise | Number of trusted reverse proxies (`0`/`false`, `true`, or a hop count) used to resolve the client IP for rate limiting. |
| `MONGO_URI` | **Yes** | — | MongoDB connection string. |
| `LOG_LEVEL` | No | `info` | Winston log level. |
| `JWT_ACCESS_SECRET` | **Yes** | — | Secret for signing access tokens (at least 32 characters). |
| `JWT_REFRESH_SECRET` | **Yes** | — | Secret for signing refresh tokens (at least 32 characters). |
| `ACCESS_TOKEN_EXPIRATION` | No | `15m` | Access-token lifetime, e.g. `15m`. |
| `REFRESH_TOKEN_EXPIRATION` | No | `7d` | Refresh-token lifetime, e.g. `7d`. |
| `WHITELIST_ADMINS` | No | empty | Legacy setting; admin registration now requires an invite. |
| `CLOUDINARY_CLOUD_NAME` | **Yes** | — | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | **Yes** | — | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | **Yes** | — | Cloudinary API secret. |

> **CORS note:** the allow-list comes from `WHITE_LISTED_ORIGINS`. In development any
> `http://localhost:*` or `http://127.0.0.1:*` origin is also accepted; all other origins
> are rejected with `403` in every environment.

> **Rate-limit note:** limits are keyed by client IP and stored in memory, so they reset on
> restart and are not shared between instances. When the API runs behind a reverse proxy,
> set `TRUST_PROXY` to the number of proxy hops so clients are not all treated as one IP.

> **Token storage note:** refresh tokens are stored as SHA-256 hashes. Tokens issued before
> hashing was introduced no longer match stored records, so existing users must log in again.
> Each refresh rotates the cookie; presenting an old token again revokes that refresh-token
> family. Password changes and account deletions also revoke all sessions.

## Security notes

- **Admin registration:** regular signup can only create `user` accounts. Registering an
  admin requires a valid, single-use invitation issued by an existing admin; invitations
  are consumed when used and checked server-side, never from the request body.
- **Access tokens:** short-lived JWT access tokens are kept in memory by clients and are
  not stored server-side. Refresh tokens live in `httpOnly` cookies with `secure` and
  `sameSite: none` in production so a cross-site frontend can send them; local
  development uses `strict`. Logging out, changing a password or deleting an account adds
  any still-valid access token to an in-memory denylist so it is rejected until expiry;
  the denylist resets on restart.
- **Refresh token families:** every refresh rotates the token and records it as part of
  a family. Presenting an old (already rotated) token again revokes that whole family,
  and deleting a user revokes all of their families.
- **Content:** article titles, article bodies and comments pass through a shared
  DOMPurify allowlist limited to basic formatting tags, with scripts, styles, forms,
  iframes, SVG, `data:` URIs and inline styles removed. Links are forced to
  `rel="noopener noreferrer nofollow"`.
- **Banner images:** uploads are checked for an allowed MIME type and matching JPEG/PNG/WebP
  magic bytes before reaching Cloudinary. Banner `publicId` values must be HTTPS Cloudinary
  URLs under `columnly_blogs/` and contain no `..` traversal; the same prefix check is
  applied again when a banner is deleted.

## API conventions

**Base URL**

```text
http://localhost:3000/api/v1
```

**Authentication**

Send the access token on protected routes:

```http
Authorization: Bearer <accessToken>
```

The refresh token lives in an `httpOnly` cookie and is sent automatically when the client
uses `withCredentials: true`. Access tokens expire quickly; call `/auth/refresh-token` to
obtain a new one. Each refresh also issues a new refresh token in the response cookie; reuse
of a rotated token is treated as theft and revokes all sessions. Use `/auth/logout-all` to
revoke every session deliberately. Auth and user responses set `Cache-Control: no-store`.

**Success responses** usually include a machine-readable `code` and a human-readable
`message`:

```json
{
  "code": "BlogCreated",
  "message": "Blog created successfully",
  "blog": { "...": "..." }
}
```

**Error responses** follow the same shape:

```json
{
  "code": "AuthenticationError",
  "message": "Access token has expired"
}
```

| Status | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Resource created |
| `204` | Success with no body (logout) |
| `400` | Invalid input or duplicate action (for example, already liked) |
| `401` | Missing, invalid or expired token |
| `403` | Authenticated but not allowed |
| `404` | Resource not found |
| `409` | Conflict (email or username already exists) |
| `413` | Uploaded file too large |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error |

**Pagination**

List endpoints accept `limit` (1–50) and `offset` (0 or greater). Responses include
`limit`, `offset` and `total` alongside the collection.

## Endpoints

### Service

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness/readiness probe; `503` when the database is disconnected |
| `GET` | `/api/v1` | Public | Welcome/version response |

### Auth — `/auth`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a user or an invited admin |
| `POST` | `/auth/login` | Public | Sign in and receive an access token |
| `POST` | `/auth/refresh-token` | Refresh cookie | Rotate the refresh token and get a new access token |
| `POST` | `/auth/logout` | Authenticated | Delete the current refresh token and clear the cookie |
| `POST` | `/auth/logout-all` | Authenticated | Revoke every refresh token for the signed-in user |

### Users — `/users`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/users/current` | User or admin | Get the signed-in profile |
| `PUT` | `/users/current` | User or admin | Update profile, password and social links |
| `DELETE` | `/users/current` | User or admin | Delete the signed-in account |
| `GET` | `/users` | Admin | List all users |
| `GET` | `/users/:userId` | Admin | Get one user |
| `DELETE` | `/users/:userId` | Admin | Delete a user |

`PUT /users/current` accepts any of: `username`, `email`, `password`, `first_name`,
`last_name`, `website`, `facebook`, `instagram`, `x`, `youtube`. Every field is optional;
omitted fields keep their current value, and email and username must stay unique.

### Blogs — `/blogs`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/blogs?limit=9&offset=0` | Public | Paginated article list |
| `GET` | `/blogs/:slug` | Public | Get an article by slug |
| `GET` | `/blogs/user/:userId` | User or admin | Articles written by a user |
| `POST` | `/blogs` | Admin | Create an article |
| `PUT` | `/blogs/:slug` | Admin | Update an article |
| `DELETE` | `/blogs/:blogId` | Admin | Delete an article |

`POST /blogs` and `PUT /blogs/:slug` use `multipart/form-data`:

| Field | Type | Required on create | Description |
| --- | --- | --- | --- |
| `banner_image` | File | **Yes** | JPG/PNG banner, maximum 2 MB |
| `title` | Text | **Yes** | Up to 180 characters; the slug is generated from it |
| `content` | Text | **Yes** | Rich text/HTML; sanitized before storage |
| `status` | Text | No | `draft` (default) or `published` |

On update, every field except `banner_image` is optional; omit the file to keep the
existing banner.

### Likes — `/likes`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/likes/blog/:blogId` | User or admin | Like a blog |
| `DELETE` | `/likes/blog/:blogId` | User or admin | Remove your like |

A second like from the same user returns `400` with `code: "AlreadyLiked"`.

### Comments — `/comments`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/comments/blog/:blogId` | User or admin | Add a comment |
| `GET` | `/comments/blog/:slug` | Public | List comments for an article |
| `GET` | `/comments` | Admin | List all comments |
| `DELETE` | `/comments/:commentId` | User or admin | Delete a comment |

Comment content is sanitized with DOMPurify and limited to 1,000 characters.

## Data models

```mermaid
erDiagram
  USER ||--o{ BLOG : writes
  USER ||--o{ COMMENT : posts
  USER ||--o{ LIKE : gives
  USER ||--o{ TOKEN : owns
  BLOG ||--o{ COMMENT : receives
  BLOG ||--o{ LIKE : receives
  COMMENT ||--o{ COMMENT : replies

  USER {
    ObjectId id
    string username
    string email
    string password
    string role
    string firstName
    string lastName
    object socialLinks
    date createdAt
    date updatedAt
  }
  BLOG {
    ObjectId id
    string title
    string slug
    string content
    object banner
    ObjectId author
    number viewsCount
    number likesCount
    number commentsCount
    string status
    date publishedAt
  }
  COMMENT {
    ObjectId id
    ObjectId blog
    ObjectId user
    string content
    ObjectId[] replies
    date createdAt
    date updatedAt
  }
  LIKE {
    ObjectId id
    ObjectId blogId
    ObjectId userId
  }
  TOKEN {
    ObjectId id
    ObjectId userId
    string token
  }
```

**Model notes**

- `User.password` is hashed in a `pre('save')` hook and excluded from queries by default
  (`select: false`). `role` is immutable after creation.
- `Blog.slug` is generated from the title with a six-character suffix for uniqueness.
  `banner` stores the Cloudinary `publicId`, `url`, `width` and `height`.
- `Blog` timestamps map `createdAt` to `publishedAt`. Run
  `npm run migrate:blog-timestamps` once after upgrading existing data: published
  posts without `publishedAt` inherit their creation time, and drafts have it cleared.
- Admin registration requires a one-time invite. Create one with
  `npm run create:admin-invite -- email@example.com` and pass the printed token as
  `inviteToken` when registering.
- `Like` records a like on a blog with a required `blogId` and `userId`.
- `Token` stores hashed refresh tokens so they can be rotated, revoked individually and revoked in bulk.

## Request examples

### Register

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "writer@example.com",
    "password": "correct-horse-battery",
    "role": "user"
  }'
```

### Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{
    "email": "writer@example.com",
    "password": "correct-horse-battery"
  }'
```

Keep the returned `accessToken`; the refresh token is stored in `cookies.txt`.

### Create a blog

```bash
curl -X POST http://localhost:3000/api/v1/blogs \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -F "title=Designing for calm" \
  --form-string "content=<p>Good interfaces leave room to think.</p>" \
  -F "status=published" \
  -F "banner_image=@./cover.jpg"
```

### Read blogs

```bash
curl "http://localhost:3000/api/v1/blogs?limit=6&offset=0"
```

### Refresh an access token

```bash
curl -X POST http://localhost:3000/api/v1/auth/refresh-token \
  -b cookies.txt
```

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start with nodemon and ts-node |
| `npm run build` | Compile TypeScript and rewrite `@/` aliases with `tsc-alias` |
| `npm start` | Run the compiled server from `dist/bootstrap.js` |
| `npm run start:prod` | Start with PM2 under the name `columnly-api` |

## Deployment

1. Create a production MongoDB Atlas cluster and a Cloudinary account.
2. Add every variable from `.env.example` to your host's environment settings. Don't set
   `NODE_ENV=production` in a way that applies **during the build** — the build needs
   devDependencies (`typescript`, `tsc-alias`, `@types/*`). Set it at runtime only.
3. Build and start:
   ```bash
   npm ci
   npm run build
   npm run start:prod
   ```
4. Terminate TLS at a reverse proxy such as Nginx or Caddy and forward to `PORT`.
   Keep `TRUST_PROXY` at its default of `1` hop in that setup.
5. Set the deployed frontend origin in the CORS allow-list in `src/config/index.ts`.
6. Never commit `.env`; inject secrets through your host's environment settings.

### Render

The repository ships a [`render.yaml`](render.yaml) Blueprint with the correct commands:

| Setting | Value |
| --- | --- |
| Build Command | `npm install --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/v1` |

`--include=dev` is required because `npm install` skips devDependencies whenever
`NODE_ENV=production` is present in the service environment, which leaves `tsc` missing
and fails the build with `sh: 1: tsc: not found`. Render already sets
`NODE_ENV=production` and `PORT` at runtime, so you don't need to add them yourself.

> In production the refresh cookie is marked `secure`, so the client and API must be
> served over HTTPS for authentication to work.

### Vercel

Vercel runs the API as a single serverless function. [`api/index.js`](api/index.js) is
the entry point; it loads the compiled app from `dist/` so the `@/` TypeScript path
aliases resolve, and [`vercel.json`](vercel.json) routes every request to it.
`src/application.ts` exports the Express app and connects to MongoDB lazily on each
invocation, while `src/bootstrap.ts` remains the long-running entry for Render and local
development. Those files intentionally avoid the names `app`, `index`, `server` and
`main` (and `package.json#main` is omitted) so Vercel's zero-config Node detection does
not pick the TypeScript sources (which still contain `@/` aliases) instead of the `api/`
function.

| Setting | Value |
| --- | --- |
| Install Command | `npm ci --include=dev` |
| Build Command | `npm run build` |
| Node.js | 22.x |
| Function | `api/index.js` (`maxDuration` 30s) |

Set the same environment variables as Render, plus `TRUST_PROXY=1`, and do not set
`PORT`. MongoDB Atlas must accept connections from Vercel's dynamic IPs (allow
`0.0.0.0/0`, or use the Atlas/Vercel integration), and the function region should be
close to the cluster.

> **Serverless tradeoffs:** rate limits and the access-token denylist live in process
> memory, so they are per-instance and reset on cold starts. When the web client and API
> are both on `*.vercel.app`, they are different sites, so the refresh cookie uses
> `SameSite=None; Secure` in production and some browsers may block it as a third-party
> cookie. For stricter behaviour, move both stores to Redis and/or serve the API from a
> subdomain of the same custom domain as the web client.

## Contributing

1. Fork the repository and create a branch:
   ```bash
   git checkout -b feat/comment-replies
   ```
2. Follow the existing layering: `routes` → `middlewares` → `validators` →
   `controllers` → `models`
3. Keep responses consistent with the existing `{ code, message, ... }` shape.
4. Validate every new input in `src/validators` and sanitize user-generated HTML.
5. Run the build and format your changes:
   ```bash
   npm run build
   npx prettier --write .
   ```
6. Open a pull request that explains the change, the motivation and how you tested it.

Good first contributions include comment replies, tag/category support, article search,
view counting, integration tests and OpenAPI documentation.

Please do not commit `.env` files, uploaded images, `node_modules` or `dist`. For security
issues, use GitHub's private security advisory rather than a public issue.

## License

Released under the [Apache License 2.0](LICENSE).

<div align="center">

Frontend repository: [RexSixT9/columnly-frontend](https://github.com/RexSixT9/columnly-frontend)

</div>
