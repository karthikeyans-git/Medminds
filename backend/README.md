# MediCase Backend API (Spring Boot)

> **MediCase** — *Real Cases. Real Doctors. Real Learning.*  
> A **Spring Boot 3.4.1 (Java 17 / Maven)** backend connecting verified doctors and medical students through real clinical case-based discussions, PDF report processing, and retrieval-augmented generation (RAG) powered by PostgreSQL (`pgvector`) and Google Gemini.

---

## 1. Prerequisites

- **Java**: JDK 17+
- **Maven**: Apache Maven 3.9+
- **PostgreSQL**: PostgreSQL 16+ with the `pgvector` extension enabled
- **Google Gemini API Key**: Valid key for `gemini-embedding-2` and Gemini generation models

---

## 2. Environment Configuration

Ensure a `.env` file exists in `backend/` with:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=medicase_db
DB_USER=postgres
DB_PASSWORD=<YOUR_DB_PASSWORD>
JWT_SECRET=<YOUR_SECURE_JWT_SECRET>
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
RAG_SIMILARITY_THRESHOLD=0.85
```

Database schema and SQL migrations are located at:
- `schema.sql`
- `src/main/resources/db/migrations/`

---

## 3. Build & Run

```powershell
# Navigate to backend/
cd backend

# Build the Spring Boot JAR
mvn clean package -DskipTests

# Run the packaged JAR
java -jar target\medicase-backend-1.0.0.jar

# Or run directly with Maven
mvn spring-boot:run
```

The server starts on **`http://localhost:5000`**.

---

## 4. API Documentation (Swagger / OpenAPI)

- **Swagger UI**: `http://localhost:5000/api-docs`
- **OpenAPI JSON**: `http://localhost:5000/api-docs.json`
- **Health Check**: `http://localhost:5000/api/health`

Use the **Authorize** button in Swagger UI with a JWT token obtained from `POST /api/auth/login`.

---

## 5. Project Structure

```
backend/
├── pom.xml
├── schema.sql
├── .env
├── .gitignore
├── data/
├── docs/
├── uploads/
└── src/
    └── main/
        ├── java/com/medicase/
        │   ├── MediCaseApplication.java
        │   ├── config/          # SecurityConfig, WebConfig, OpenApiConfig
        │   ├── controller/      # 17 REST controllers (/api/**)
        │   ├── exception/       # ApiException, GlobalExceptionHandler
        │   ├── security/        # JwtService, JwtAuthFilter, UserPrincipal
        │   ├── service/         # PDFBox, Gemini AI, RAG, DoctorVerification
        │   └── util/            # RowFormatter
        └── resources/
            ├── application.properties
            └── db/migrations/   # PostgreSQL SQL migrations
```
