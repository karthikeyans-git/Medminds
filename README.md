# MedMinds

MedMinds is a full-stack medical case discussion and learning platform designed to help doctors and medical students share case reports, discuss clinical questions, and explore medical documents with AI-assisted retrieval.

> **Important:** MedMinds is an educational and collaboration tool. AI-generated content is not a substitute for professional medical judgment, diagnosis, or treatment.

## Features

- **Role-based access:** Separate experiences for doctors, students, and administrators.
- **Authentication:** User registration and login with JWT-based authentication.
- **Case feed:** Browse and explore medical case discussions.
- **Case interaction:** View case details, post comments and replies, and save cases.
- **Ask a Doctor:** Submit questions and support discussion between users.
- **Messaging and notifications:** Communicate with other users and receive activity updates.
- **Doctor verification:** Support doctor verification workflows and administrative review.
- **AI-assisted document Q&A:** Retrieve relevant passages from uploaded medical PDFs and use them as context for AI-generated responses.
- **Student learning feed:** Share and discuss educational posts and materials.

## Technology Stack

### Frontend
- React
- Vite
- JavaScript
- Tailwind CSS

### Backend
- Java
- Spring Boot
- Spring Security
- JWT authentication
- Maven

### Data and AI
- PostgreSQL
- pgvector for vector similarity search
- Gemini API for AI-assisted responses and embeddings
- Retrieval-Augmented Generation (RAG) for document-grounded question answering

## Project Structure

```text
medminds/
├── backend/
│   ├── src/main/java/       # Spring Boot application source
│   ├── src/main/resources/  # Application configuration and migrations
│   ├── docs/                # API documentation
│   ├── pom.xml              # Maven configuration
│   └── schema.sql
├── src/
│   ├── components/          # Reusable React components
│   ├── pages/               # Application pages
│   ├── services/             # Frontend API and service logic
│   └── ...
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## Prerequisites

Install the following before running the application:

- Node.js and npm
- Java 17 or a compatible JDK
- Maven (or use the Maven wrapper if one is added to the project)
- PostgreSQL with the pgvector extension enabled
- A Gemini API key for AI features

## Running the Application

The frontend and backend are separate applications. Run them in separate terminals.

### 1. Backend

1. Create a PostgreSQL database for the application.
2. Enable the pgvector extension in the database if you intend to use the RAG features.
3. Configure the database connection, JWT settings, and Gemini credentials in the backend configuration or environment variables used by your local setup.
4. From the project root, enter the backend directory and start the Spring Boot application:

```bash
cd backend
mvn spring-boot:run
```

### 2. Frontend

From the project root, install dependencies and start the Vite development server:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite in your terminal.

> Configuration property names and required environment variables depend on the current backend and frontend implementation. Do not commit `.env` files, API keys, database passwords, JWT secrets, or real patient information to source control.

## API Documentation

The backend API documentation files are available in:

- `backend/docs/openapi.yaml`
- `backend/docs/openapi.json`

## Security and Privacy

- Keep API keys, database credentials, and JWT secrets outside version control.
- Use synthetic or de-identified information for demonstrations and testing.
- Do not upload confidential patient records or personally identifiable medical information.
- Review AI-generated responses against trusted clinical sources before relying on them.

## Current Status

MedMinds is an actively developed project. Features and setup instructions may change as the application evolves.

## License

No license has been specified yet. Unless a license is added, all rights remain with the copyright holder.
