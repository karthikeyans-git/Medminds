# MediCase Backend API Documentation

> **MediCase** — *Real Cases. Real Doctors. Real Learning.*  
> An AI-powered clinical education platform connecting verified doctors and medical students through real clinical case-based discussions and retrieval-augmented generation (RAG).

---

## 1. Quick Start

### Prerequisites
- **Node.js**: v18+ (tested on Node v22.14.0)
- **PostgreSQL**: PostgreSQL 16+ or 18 with the `pgvector` extension enabled (`vector` v0.8.6+)
- **Google Gemini API Key**: Valid key for `gemini-embedding-2` and `gemini-2.5-flash`

### Installation
```bash
# Navigate to the backend directory
cd backend

# Install dependencies
npm install
```

### Environment Configuration
Ensure a `.env` file exists in the `backend/` directory with the following variables:
```env
PORT=5000
DATABASE_URL=postgresql://postgres:<PASSWORD>@localhost:5432/medicase_db
JWT_SECRET=<YOUR_SECURE_JWT_SECRET>
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
```

### Running the Backend Server
```bash
# Development mode with nodemon
npm run dev

# Or standard production start
npm start
```
The server will start listening on `http://localhost:5000`.

---

## 2. Interactive Swagger UI Documentation

MediCase provides an interactive OpenAPI 3.0 documentation interface powered by Swagger UI.

- **Swagger UI Dashboard**: [http://localhost:5000/api-docs](http://localhost:5000/api-docs)
- **Raw OpenAPI 3.0.3 JSON Spec**: [http://localhost:5000/api-docs.json](http://localhost:5000/api-docs.json)
- **Static JSON Specification**: `backend/docs/openapi.json`
- **Static YAML Specification**: `backend/docs/openapi.yaml`

---

## 3. How to Authenticate & Test via Swagger UI

Most endpoints in MediCase are protected by JWT Bearer authentication.

### Step 1: Obtain a JWT Bearer Token
1. Open [http://localhost:5000/api-docs](http://localhost:5000/api-docs) in your browser.
2. Scroll to the **Authentication** tag.
3. Open `POST /api/auth/login` and click **Try it out**.
4. In the request body, supply your credentials:
   ```json
   {
     "email": "student@example.com",
     "password": "Password123!"
   }
   ```
5. Click **Execute**.
6. From the JSON response, copy the `token` string (e.g. `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`).

### Step 2: Authorize in Swagger UI
1. Scroll to the top of the Swagger UI page and click the green **Authorize** button (with lock icon).
2. Under `bearerAuth (http, Bearer)`, enter your token. You may enter just the raw token string (or prefix with `Bearer `).
3. Click **Authorize**, then click **Close**.
4. All protected endpoints will now include the `Authorization: Bearer <TOKEN>` header automatically.

### Step 3: Test Endpoints Using "Try it out"
1. Select any endpoint (e.g., `GET /api/cases`, `GET /api/users/me`, or `POST /api/ai/rag`).
2. Click **Try it out**.
3. Fill in query parameters, path variables, or request body payloads.
4. Click **Execute**.
5. Inspect the real HTTP status code, response headers, and response body.

---

## 4. API Endpoints Overview (38 Documented Endpoints)

| Tag | Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/api/health` | Service health check | No |
| **Authentication** | `POST` | `/api/auth/register/student` | Register a new medical student | No |
| | `POST` | `/api/auth/register/doctor` | Register a new doctor | No |
| | `POST` | `/api/auth/login` | User login & JWT issuance | No |
| | `GET` | `/api/auth/me` | Fetch authenticated user profile | Yes |
| **Users** | `GET` | `/api/users` | List users with optional role filter | Yes |
| | `GET` | `/api/users/:id` | Fetch specific user by ID | Yes |
| **Doctors** | `GET` | `/api/doctors/me` | Fetch doctor profile and verification | Yes |
| **Cases** | `POST` | `/api/cases` | Publish a new clinical case | Yes (Doctor) |
| | `GET` | `/api/cases` | List approved clinical cases | No |
| | `GET` | `/api/cases/:id` | Get full clinical case details | No |
| | `PATCH` | `/api/cases/:id` | Update case (Author doctor only) | Yes (Doctor) |
| | `POST` | `/api/cases/:id/approve` | Approve clinical case | Yes (Admin) |
| **Questions** | `POST` | `/api/questions` | Ask a question on a clinical case | Yes (Student) |
| | `POST` | `/api/questions/:id/answer` | Answer a student question | Yes (Doctor) |
| | `GET` | `/api/questions` | Get questions for a case | Yes |
| **Comments** | `GET` | `/api/comments/case/:caseId` | List comments for a case | No |
| | `POST` | `/api/comments` | Post a comment on a case | Yes |
| | `PATCH` | `/api/comments/:id` | Edit comment (Author only) | Yes |
| | `DELETE` | `/api/comments/:id` | Delete comment (Author/Admin) | Yes |
| **Replies** | `GET` | `/api/replies/comment/:commentId` | List replies for a comment | No |
| | `POST` | `/api/replies` | Reply to a comment | Yes |
| | `PATCH` | `/api/replies/:id` | Edit reply (Author only) | Yes |
| | `DELETE` | `/api/replies/:id` | Delete reply (Author/Admin) | Yes |
| **Saved Cases** | `GET` | `/api/saved-cases` | List user's bookmarked cases | Yes |
| | `POST` | `/api/saved-cases/toggle` | Toggle bookmark status on a case | Yes |
| **Messaging** | `GET` | `/api/conversations` | List user conversations | Yes |
| | `GET` | `/api/messages/conversation/:conversationId` | Get messages in a conversation | Yes |
| | `POST` | `/api/messages` | Send direct message | Yes |
| **Notifications** | `GET` | `/api/notifications` | List user notifications | Yes |
| | `PATCH` | `/api/notifications/:id/read` | Mark notification as read | Yes |
| **Reports** | `POST` | `/api/reports` | Submit content moderation report | Yes |
| **Admin** | `GET` | `/api/admin/stats` | Platform statistics and metrics | Yes (Admin) |
| | `POST` | `/api/admin/doctors/:id/verify` | Verify doctor credentials | Yes (Admin) |
| **AI & RAG** | `POST` | `/api/ai/embed` | Generate 768-d Gemini embedding | Yes |
| | `POST` | `/api/ai/search` | Search cases via pgvector cosine distance | Yes |
| | `POST` | `/api/ai/case-distance/:caseId` | Compare query distance against case | Yes |
| | `POST` | `/api/ai/rag` | Grounded AI Q&A via retrieved case context | Yes |

---

## 5. Security & Sensitive Data Protection

- Real secrets (`GEMINI_API_KEY`, `JWT_SECRET`, database credentials) are stored exclusively in `.env` and are never exposed in OpenAPI specifications, Swagger UI, or response schemas.
- Placeholders such as `Bearer <JWT_TOKEN>` are used across all Swagger documentation examples.
