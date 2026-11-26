// backend/src/config/swagger.js
const swaggerUi = require('swagger-ui-express');

const PORT = process.env.PORT || 5000;

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'MediCase API',
    version: '1.0.0',
    description:
      'REST API for MediCase, an AI-powered medical education platform connecting verified doctors and medical students through real clinical case-based learning.'
  },
  servers: [
    {
      url: `http://localhost:${PORT}`,
      description: 'Local development server'
    },
    {
      url: '/',
      description: 'Current host'
    }
  ],
  tags: [
    { name: 'Health', description: 'System health monitoring endpoints' },
    { name: 'Authentication', description: 'User registration, login, and session validation' },
    { name: 'Users', description: 'User profile retrieval and management' },
    { name: 'Doctors', description: 'Doctor-specific profiles and verification status' },
    { name: 'Cases', description: 'Clinical case publishing, editing, and exploration' },
    { name: 'Questions', description: 'Student-to-doctor question escalation and answering' },
    { name: 'Comments', description: 'Case study discussions and comments' },
    { name: 'Replies', description: 'Nested replies to case study comments' },
    { name: 'Saved Cases', description: 'User bookmarks and saved clinical cases' },
    { name: 'Messaging', description: 'Direct 1-on-1 communication between platform users' },
    { name: 'Notifications', description: 'User alerts and platform event notifications' },
    { name: 'Reports', description: 'Content moderation and user reporting' },
    { name: 'Admin', description: 'Platform administration and doctor verification' },
    { name: 'AI & RAG', description: 'Gemini embedding, pgvector similarity search, and RAG grounded Q&A' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Provide your JWT bearer token in the format: Bearer <JWT_TOKEN>'
      }
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Error description message' }
        }
      },
      AuthTokenResponse: {
        type: 'object',
        properties: {
          token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }
        }
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Priya Patel' },
          email: { type: 'string', example: 'priya.p@student.aiims.edu' },
          role: { type: 'string', enum: ['STUDENT', 'DOCTOR', 'ADMIN'], example: 'STUDENT' },
          profile_photo: { type: 'string', nullable: true, example: 'https://images.unsplash.com/...' },
          status: { type: 'string', example: 'ACTIVE' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      StudentProfile: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 1 },
          roll_number: { type: 'string', example: 'AIIMS-MBBS-2023-042' },
          college: { type: 'string', example: 'All India Institute of Medical Sciences (AIIMS), New Delhi' },
          course: { type: 'string', example: 'MBBS' },
          academic_year: { type: 'string', example: '3rd Year' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      DoctorProfile: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 2 },
          license_id: { type: 'string', example: 'MCI-IND-2018-88492' },
          registration_authority: { type: 'string', example: 'Medical Council of India (MCI)' },
          specialty: { type: 'string', enum: ['Neurology', 'Orthopedics', 'Cardiology'], example: 'Cardiology' },
          phone: { type: 'string', example: '+91 98765 43210' },
          bio: { type: 'string', example: 'Senior Interventional Cardiologist specializing in acute coronary syndromes.' },
          verification_status: { type: 'string', enum: ['PENDING', 'VERIFIED', 'REJECTED'], example: 'VERIFIED' },
          verified_at: { type: 'string', format: 'date-time', nullable: true },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      Case: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 2 },
          doctor_id: { type: 'integer', example: 2 },
          title: { type: 'string', example: 'Acute Inferior Wall STEMI with Right Ventricular Infarction' },
          specialty: { type: 'string', example: 'Cardiology' },
          patient_presentation: { type: 'string', example: '58-year-old male presents with severe crushing substernal chest pressure...' },
          relevant_history: { type: 'string', example: 'Hypertension (10 years on Amlodipine), 25 pack-year smoking history...' },
          diagnosis: { type: 'string', example: 'Acute Inferior Wall STEMI complicated by Hemodynamically Significant RV Infarction.' },
          key_findings: { type: 'string', example: '["ST elevation in II, III, aVF", "ST elevation >1mm in lead V4R"]' },
          decision_points: { type: 'string', example: '[{"question": "Which intervention is CONTRAINDICATED?", "options": [...]}]' },
          procedure_treatment: { type: 'string', example: 'Emergency primary PCI via right radial approach; 1000 mL IV normal saline bolus.' },
          complications: { type: 'string', example: 'Transient 2:1 second-degree AV block resolved spontaneously.' },
          outcome: { type: 'string', example: 'Patient stabilized rapidly following RCA revascularization.' },
          learning_points: { type: 'string', example: '["Obtain V4R in all inferior STEMIs", "Avoid nitrates in RV infarction"]' },
          status: { type: 'string', enum: ['DRAFT', 'AI_STRUCTURED', 'PENDING_DOCTOR_REVIEW', 'PUBLISHED', 'REJECTED', 'HIDDEN'], example: 'PUBLISHED' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
          published_at: { type: 'string', format: 'date-time', nullable: true }
        }
      },
      Question: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          student_id: { type: 'integer', example: 1 },
          doctor_id: { type: 'integer', example: 2 },
          case_id: { type: 'integer', example: 2 },
          question: { type: 'string', example: 'Which findings in this case support right ventricular involvement?' },
          status: { type: 'string', enum: ['PENDING', 'ANSWERED', 'CLOSED'], example: 'PENDING' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      DoctorAnswer: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          question_id: { type: 'integer', example: 1 },
          doctor_id: { type: 'integer', example: 2 },
          answer: { type: 'string', example: 'Lead V4R ST elevation and the classic triad of hypotension, elevated JVP with clear lungs.' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      Comment: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          case_id: { type: 'integer', example: 2 },
          user_id: { type: 'integer', example: 1 },
          content: { type: 'string', example: 'Excellent case! Clarified why nitrates were contraindicated.' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      CommentReply: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          comment_id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 2 },
          content: { type: 'string', example: 'Remember: Hypotension + Inferior STEMI + Clear Lungs = RV Infarction.' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      SavedCase: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 1 },
          case_id: { type: 'integer', example: 2 },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      Conversation: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      Message: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          conversation_id: { type: 'integer', example: 1 },
          sender_id: { type: 'integer', example: 1 },
          content: { type: 'string', example: 'Hello Dr. Kumar, regarding the RV STEMI case...' },
          created_at: { type: 'string', format: 'date-time' },
          read_at: { type: 'string', format: 'date-time', nullable: true }
        }
      },
      Notification: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 1 },
          type: { type: 'string', example: 'QUESTION_ANSWERED' },
          title: { type: 'string', example: 'Your Question Answered' },
          message: { type: 'string', example: 'A doctor answered your question on Case #2.' },
          related_id: { type: 'integer', example: 1 },
          is_read: { type: 'boolean', example: false },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      Report: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          reporter_id: { type: 'integer', example: 1 },
          reported_user_id: { type: 'integer', nullable: true, example: null },
          case_id: { type: 'integer', nullable: true, example: 2 },
          comment_id: { type: 'integer', nullable: true, example: null },
          reason: { type: 'string', example: 'Potential patient privacy concern' },
          description: { type: 'string', example: 'Please review clinical notes for patient identifiers.' },
          status: { type: 'string', enum: ['OPEN', 'RESOLVED', 'DISMISSED'], example: 'OPEN' },
          created_at: { type: 'string', format: 'date-time' },
          resolved_at: { type: 'string', format: 'date-time', nullable: true }
        }
      },
      RAGResponse: {
        type: 'object',
        properties: {
          answer: { type: 'string', example: 'The findings supporting right ventricular involvement include ST elevation in lead V4R, hypotension, elevated JVP with clear lungs...' },
          sources: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                case_id: { type: 'integer', example: 2 },
                title: { type: 'string', example: 'Acute Inferior Wall STEMI with Right Ventricular Infarction' },
                similarity: { type: 'number', format: 'float', example: 0.82 }
              }
            }
          },
          grounded: { type: 'boolean', example: true },
          escalation_required: { type: 'boolean', example: false },
          canEscalate: { type: 'boolean', example: false },
          isUncertain: { type: 'boolean', example: false },
          caseId: { type: 'integer', example: 2 },
          caseTitle: { type: 'string', example: 'Acute Inferior Wall STEMI with Right Ventricular Infarction' },
          specialty: { type: 'string', example: 'Cardiology' },
          distance: { type: 'number', format: 'float', example: 0.193086 },
          question: { type: 'string', example: 'Which findings in this case support right ventricular involvement?' },
          modelUsed: { type: 'string', example: 'gemini-3.1-flash-lite' },
          contextLength: { type: 'integer', example: 3621 }
        }
      }
    }
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Server Health Check',
        description: 'Verify backend API operational status.',
        responses: {
          200: {
            description: 'API is running normally',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { status: { type: 'string', example: 'ok' } }
                }
              }
            }
          }
        }
      }
    },
    '/api/auth/register/student': {
      post: {
        tags: ['Authentication'],
        summary: 'Register Medical Student',
        description: 'Creates a new student user and linked academic profile. Returns a JWT bearer token.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password', 'roll_number', 'college'],
                properties: {
                  name: { type: 'string', example: 'Priya Patel' },
                  email: { type: 'string', example: 'priya.patel.2024@aiims.edu' },
                  password: { type: 'string', example: 'StudentPass123!' },
                  roll_number: { type: 'string', example: 'AIIMS-MBBS-2024-089' },
                  college: { type: 'string', example: 'All India Institute of Medical Sciences (AIIMS), New Delhi' },
                  course: { type: 'string', example: 'MBBS' },
                  academic_year: { type: 'string', example: '3rd Year' }
                }
              }
            }
          }
        },
        responses: {
          201: {
            description: 'Student successfully registered',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthTokenResponse' } } }
          },
          400: { description: 'Missing required fields (name, email, password, roll_number, college)', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          409: { description: 'Email or student roll number + college already registered', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/auth/register/doctor': {
      post: {
        tags: ['Authentication'],
        summary: 'Register Doctor (Pending Verification)',
        description: 'Creates a new physician account with medical license registration. Initial verification status is PENDING.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password', 'license_id'],
                properties: {
                  name: { type: 'string', example: 'Dr. Arun Kumar' },
                  email: { type: 'string', example: 'arun.kumar@aiims.edu' },
                  password: { type: 'string', example: 'doctor123' },
                  license_id: { type: 'string', example: 'MCI-IND-2018-88492' },
                  registration_authority: { type: 'string', example: 'Medical Council of India (MCI)' },
                  specialty: { type: 'string', enum: ['Cardiology', 'Orthopedics', 'Neurology'], example: 'Cardiology' },
                  phone: { type: 'string', example: '+91 98765 43210' },
                  bio: { type: 'string', example: 'Senior Interventional Cardiologist specializing in acute coronary syndromes.' }
                }
              }
            }
          }
        },
        responses: {
          201: {
            description: 'Doctor successfully registered (pending admin review)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthTokenResponse' } } }
          },
          400: { description: 'Missing required fields', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          409: { description: 'Email already registered', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Login User',
        description: 'Authenticates student, doctor, or administrator with email and password.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'priya.p@student.aiims.edu' },
                  password: { type: 'string', example: 'student123' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Login successful',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthTokenResponse' } } }
          },
          400: { description: 'Missing email or password', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get Current Authenticated User & Profile',
        description: 'Returns the currently authenticated user record and role-specific profile (student or doctor).',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User and profile details',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    profile: { type: 'object' }
                  }
                }
              }
            }
          },
          401: { description: 'Unauthorized or missing token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'List All Users (Admin Only)',
        description: 'Retrieves all registered platform users. Requires authenticated ADMIN role.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Array of users',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/User' } } } }
          },
          401: { description: 'Unauthenticated', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          403: { description: 'Forbidden (Requires ADMIN role)', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Get User By ID',
        description: 'Retrieves a single user profile. Accessible to self or users with ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'User ID' }
        ],
        responses: {
          200: { description: 'User record', content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } } },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Not authorized to view other profiles)' },
          404: { description: 'User not found' }
        }
      }
    },
    '/api/doctors/me': {
      get: {
        tags: ['Doctors'],
        summary: 'Get Authenticated Doctor Profile',
        description: 'Returns the verified or pending credentials and specialty for the logged-in physician. Requires authenticated DOCTOR role.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Doctor profile record', content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorProfile' } } } },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Requires DOCTOR role)' },
          404: { description: 'Doctor profile not found' }
        }
      }
    },
    '/api/cases': {
      post: {
        tags: ['Cases'],
        summary: 'Create Clinical Case (Doctor Only)',
        description: 'Submits a new clinical case in DRAFT status. Requires authenticated DOCTOR role.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'specialty', 'patientPresentation'],
                properties: {
                  title: { type: 'string', example: 'Acute Inferior Wall STEMI' },
                  specialty: { type: 'string', example: 'Cardiology' },
                  patientPresentation: { type: 'string', example: 'Crushing chest pressure radiating to arm...' },
                  relevantHistory: { type: 'string', example: 'Hypertension, smoker' },
                  diagnosis: { type: 'string', example: 'Acute Inferior Wall STEMI' },
                  keyFindings: { type: 'array', items: { type: 'string' } },
                  decisionPoints: { type: 'array', items: { type: 'object' } },
                  procedureTreatment: { type: 'string', example: 'Primary PCI' },
                  complications: { type: 'string', example: 'None' },
                  outcome: { type: 'string', example: 'Discharged on DAPT' },
                  learningPoints: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Draft case created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Case' } } } },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Requires DOCTOR role)' }
        }
      },
      get: {
        tags: ['Cases'],
        summary: 'List Cases (Filterable)',
        description: 'Retrieves published or draft clinical cases. Accessible to any authenticated user.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'specialty', in: 'query', schema: { type: 'string' }, description: 'Filter by specialty (e.g. Cardiology)' },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'AI_STRUCTURED', 'PENDING_DOCTOR_REVIEW', 'PUBLISHED', 'REJECTED', 'HIDDEN'] }, description: 'Filter by case status' }
        ],
        responses: {
          200: { description: 'Array of cases', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Case' } } } } },
          401: { description: 'Unauthenticated' }
        }
      }
    },
    '/api/cases/{id}': {
      get: {
        tags: ['Cases'],
        summary: 'Get Case By ID',
        description: 'Fetches single complete clinical case study details.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Case ID' }
        ],
        responses: {
          200: { description: 'Case details', content: { 'application/json': { schema: { $ref: '#/components/schemas/Case' } } } },
          401: { description: 'Unauthenticated' },
          404: { description: 'Case not found' }
        }
      },
      patch: {
        tags: ['Cases'],
        summary: 'Update Case (Authoring Doctor Only)',
        description: 'Updates clinical case fields. Only the authoring physician can modify their case.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Case ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  specialty: { type: 'string' },
                  patientPresentation: { type: 'string' },
                  relevantHistory: { type: 'string' },
                  diagnosis: { type: 'string' },
                  keyFindings: { type: 'array', items: { type: 'string' } },
                  decisionPoints: { type: 'array', items: { type: 'object' } },
                  procedureTreatment: { type: 'string' },
                  complications: { type: 'string' },
                  outcome: { type: 'string' },
                  learningPoints: { type: 'array', items: { type: 'string' } },
                  status: { type: 'string', enum: ['DRAFT', 'AI_STRUCTURED', 'PENDING_DOCTOR_REVIEW', 'PUBLISHED', 'REJECTED', 'HIDDEN'] }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Updated case', content: { 'application/json': { schema: { $ref: '#/components/schemas/Case' } } } },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Not case owner)' },
          404: { description: 'Case not found' }
        }
      }
    },
    '/api/cases/{id}/approve': {
      post: {
        tags: ['Cases'],
        summary: 'Approve & Publish Case (Verified Doctor Only)',
        description: 'Changes case status to PUBLISHED and asynchronously generates pgvector embeddings. Requires verified DOCTOR role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Case ID' }
        ],
        responses: {
          200: {
            description: 'Case approved and published',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Case published' },
                    case: { $ref: '#/components/schemas/Case' }
                  }
                }
              }
            }
          },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Doctor not verified or not case owner)' },
          404: { description: 'Case not found' }
        }
      }
    },
    '/api/questions': {
      post: {
        tags: ['Questions'],
        summary: 'Submit Student Question',
        description: 'Escalates a clinical question to the contributing physician. Generates and stores 768-dim vector embedding in questions.embedding.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['caseId', 'doctorId', 'question'],
                properties: {
                  caseId: { type: 'integer', example: 2 },
                  doctorId: { type: 'integer', example: 2 },
                  question: { type: 'string', example: 'Which findings in this case support right ventricular involvement?' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Question created and escalated', content: { 'application/json': { schema: { $ref: '#/components/schemas/Question' } } } },
          401: { description: 'Unauthenticated' }
        }
      },
      get: {
        tags: ['Questions'],
        summary: 'List Questions',
        description: 'Lists questions filtered for current user (student sees their questions, doctor sees questions on their cases, admin sees all).',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Array of questions', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Question' } } } } },
          401: { description: 'Unauthenticated' }
        }
      }
    },
    '/api/questions/{id}/answer': {
      post: {
        tags: ['Questions'],
        summary: 'Answer Question (Assigned Doctor Only)',
        description: 'Records physician response in doctor_answers, marks question as ANSWERED, and notifies student.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Question ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['answer'],
                properties: {
                  answer: { type: 'string', example: 'Lead V4R ST elevation and the classic triad of hypotension, elevated JVP with clear lungs.' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Doctor answer recorded', content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorAnswer' } } } },
          401: { description: 'Unauthenticated' },
          403: { description: 'Forbidden (Not assigned doctor)' },
          404: { description: 'Question not found' }
        }
      }
    },
    '/api/comments/case/{caseId}': {
      get: {
        tags: ['Comments'],
        summary: 'Get Case Comments',
        description: 'Fetches discussion comments for a specific case.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'caseId', in: 'path', required: true, schema: { type: 'integer' }, description: 'Case ID' }
        ],
        responses: {
          200: { description: 'Array of comments', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Comment' } } } } }
        }
      }
    },
    '/api/comments': {
      post: {
        tags: ['Comments'],
        summary: 'Add Case Comment',
        description: 'Posts a new discussion comment on a case study.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['caseId', 'content'],
                properties: {
                  caseId: { type: 'integer', example: 2 },
                  content: { type: 'string', example: 'Thank you Dr. Arun, the explanation of preload sensitivity makes complete sense.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Comment created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Comment' } } } },
          401: { description: 'Unauthenticated' }
        }
      }
    },
    '/api/comments/{id}': {
      patch: {
        tags: ['Comments'],
        summary: 'Edit Comment (Author Only)',
        description: 'Modifies text content of an existing comment.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Comment ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: { content: { type: 'string', example: 'Updated comment text' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Updated comment', content: { 'application/json': { schema: { $ref: '#/components/schemas/Comment' } } } },
          403: { description: 'Not your comment' },
          404: { description: 'Comment not found' }
        }
      },
      delete: {
        tags: ['Comments'],
        summary: 'Delete Comment (Author or Admin)',
        description: 'Permanently removes a discussion comment.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Comment ID' }
        ],
        responses: {
          200: { description: 'Comment deleted', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string', example: 'Comment deleted' } } } } } },
          403: { description: 'Forbidden' },
          404: { description: 'Comment not found' }
        }
      }
    },
    '/api/replies/comment/{commentId}': {
      get: {
        tags: ['Replies'],
        summary: 'Get Comment Replies',
        description: 'Retrieves nested discussion replies for a parent comment.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'commentId', in: 'path', required: true, schema: { type: 'integer' }, description: 'Comment ID' }
        ],
        responses: {
          200: { description: 'Array of replies', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/CommentReply' } } } } }
        }
      }
    },
    '/api/replies': {
      post: {
        tags: ['Replies'],
        summary: 'Add Reply to Comment',
        description: 'Adds a threaded reply to a discussion comment.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['commentId', 'content'],
                properties: {
                  commentId: { type: 'integer', example: 1 },
                  content: { type: 'string', example: 'Glad it helped! Remember the hypotension + clear lungs triad.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Reply posted', content: { 'application/json': { schema: { $ref: '#/components/schemas/CommentReply' } } } }
        }
      }
    },
    '/api/replies/{id}': {
      patch: {
        tags: ['Replies'],
        summary: 'Edit Reply (Author Only)',
        description: 'Updates text of a comment reply.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Reply ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: { content: { type: 'string' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Updated reply', content: { 'application/json': { schema: { $ref: '#/components/schemas/CommentReply' } } } },
          403: { description: 'Not your reply' },
          404: { description: 'Reply not found' }
        }
      },
      delete: {
        tags: ['Replies'],
        summary: 'Delete Reply (Author or Admin)',
        description: 'Removes a threaded reply.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Reply ID' }
        ],
        responses: {
          200: { description: 'Reply deleted', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string', example: 'Reply deleted' } } } } } }
        }
      }
    },
    '/api/saved-cases': {
      get: {
        tags: ['Saved Cases'],
        summary: 'List Saved Cases for Current User',
        description: 'Retrieves all clinical cases bookmarked by the authenticated student or doctor.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Array of bookmarked cases', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Case' } } } } }
        }
      }
    },
    '/api/saved-cases/toggle': {
      post: {
        tags: ['Saved Cases'],
        summary: 'Toggle Save / Bookmark Case',
        description: 'Adds or removes a case from user bookmarks.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['caseId'],
                properties: { caseId: { type: 'integer', example: 2 } }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Save toggle result',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    saved: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Case saved' }
                  }
                }
              }
            }
          }
        }
      }
    },
    '/api/conversations': {
      get: {
        tags: ['Messaging'],
        summary: 'List User Conversations',
        description: 'Retrieves chat conversations that the authenticated user participates in.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Array of conversations', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Conversation' } } } } }
        }
      }
    },
    '/api/messages/conversation/{conversationId}': {
      get: {
        tags: ['Messaging'],
        summary: 'Get Messages in Conversation',
        description: 'Retrieves chronological messages for an active 1-on-1 dialogue.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'conversationId', in: 'path', required: true, schema: { type: 'integer' }, description: 'Conversation ID' }
        ],
        responses: {
          200: { description: 'Array of messages', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Message' } } } } }
        }
      }
    },
    '/api/messages': {
      post: {
        tags: ['Messaging'],
        summary: 'Send Direct Message',
        description: 'Sends a direct message within an existing conversation.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['conversationId', 'content'],
                properties: {
                  conversationId: { type: 'integer', example: 1 },
                  content: { type: 'string', example: 'Hello Dr. Kumar, I had a follow-up question regarding ECG lead V4R.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Message sent', content: { 'application/json': { schema: { $ref: '#/components/schemas/Message' } } } }
        }
      }
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List User Notifications',
        description: 'Returns real-time platform notifications (Q&A answers, verifications, case updates).',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Array of notifications', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Notification' } } } } }
        }
      }
    },
    '/api/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark Notification as Read',
        description: 'Updates notification read status to true.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Notification ID' }
        ],
        responses: {
          200: { description: 'Updated notification', content: { 'application/json': { schema: { $ref: '#/components/schemas/Notification' } } } }
        }
      }
    },
    '/api/reports': {
      post: {
        tags: ['Reports'],
        summary: 'Create Moderation Report',
        description: 'Submits a safety, policy, or privacy report to platform administrators.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: {
                  reportedUserId: { type: 'integer', nullable: true, example: null },
                  caseId: { type: 'integer', nullable: true, example: 2 },
                  commentId: { type: 'integer', nullable: true, example: null },
                  reason: { type: 'string', example: 'Patient Privacy' },
                  description: { type: 'string', example: 'Please review potential patient identifier in history notes.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Report filed successfully', content: { 'application/json': { schema: { $ref: '#/components/schemas/Report' } } } }
        }
      }
    },
    '/api/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'System Overview Statistics (Admin Only)',
        description: 'Returns aggregate count of users, cases, pending doctor verification requests, and open reports. Requires authenticated ADMIN role.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Platform metrics',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    totalUsers: { type: 'integer', example: 12 },
                    totalCases: { type: 'integer', example: 6 },
                    openReports: { type: 'integer', example: 1 },
                    pendingVerifications: { type: 'integer', example: 2 }
                  }
                }
              }
            }
          },
          403: { description: 'Forbidden (Requires ADMIN role)' }
        }
      }
    },
    '/api/admin/doctors/{id}/verify': {
      post: {
        tags: ['Admin'],
        summary: 'Verify or Reject Doctor Credentials (Admin Only)',
        description: 'Approves (VERIFIED) or rejects (REJECTED) medical council license registration. Requires authenticated ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Doctor Profile ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['VERIFIED', 'REJECTED'], example: 'VERIFIED' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Updated doctor profile', content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorProfile' } } } },
          403: { description: 'Forbidden (Requires ADMIN role)' }
        }
      }
    },
    '/api/ai/embed': {
      post: {
        tags: ['AI & RAG'],
        summary: 'Generate Vector Embedding',
        description: 'Generates a 768-dimensional float embedding using Google Gemini (gemini-embedding-2).',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['text'],
                properties: {
                  text: { type: 'string', example: 'Acute inferior wall myocardial infarction with right ventricular involvement.' },
                  outputDimensionality: { type: 'integer', default: 768, example: 768 }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Vector embedding generated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    dimensions: { type: 'integer', example: 768 },
                    values: { type: 'array', items: { type: 'number' }, example: [-0.01076, 0.00857, -0.00977] }
                  }
                }
              }
            }
          },
          400: { description: 'Missing text parameter' }
        }
      }
    },
    '/api/ai/search': {
      post: {
        tags: ['AI & RAG'],
        summary: 'pgvector Case Semantic Search',
        description: 'Performs cosine similarity search (embedding <=> $1::vector) across published cases using query vector embedding.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['query'],
                properties: {
                  query: { type: 'string', example: 'RV infarction and clear lungs' },
                  caseId: { type: 'integer', nullable: true, example: 2 },
                  specialty: { type: 'string', nullable: true, example: 'Cardiology' },
                  limit: { type: 'integer', default: 5, example: 5 }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Ranked cases by semantic distance',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    results: {
                      type: 'array',
                      items: {
                        allOf: [
                          { $ref: '#/components/schemas/Case' },
                          {
                            type: 'object',
                            properties: {
                              distance: { type: 'number', format: 'float', example: 0.170992 }
                            }
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    '/api/ai/case-distance/{caseId}': {
      post: {
        tags: ['AI & RAG'],
        summary: 'Target Case Vector Distance',
        description: 'Calculates semantic cosine distance between query embedding and target case embedding.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'caseId', in: 'path', required: true, schema: { type: 'integer' }, description: 'Target Case ID' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['query'],
                properties: { query: { type: 'string', example: 'What are the RV findings?' } }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Target case with computed distance',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    case: {
                      allOf: [
                        { $ref: '#/components/schemas/Case' },
                        { type: 'object', properties: { distance: { type: 'number', example: 0.170992 } } }
                      ]
                    }
                  }
                }
              }
            }
          },
          404: { description: 'Case not found' }
        }
      }
    },
    '/api/ai/rag': {
      post: {
        tags: ['AI & RAG'],
        summary: 'RAG Grounded Case Question Answering',
        description: 'End-to-end RAG pipeline: embeds student query via gemini-embedding-2, retrieves target case record via pgvector, constructs structured clinical context, and synthesizes a grounded answer via Gemini with Ask Doctor escalation detection.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['caseId', 'question'],
                properties: {
                  caseId: { type: 'integer', example: 2 },
                  question: { type: 'string', example: 'Which findings in this case support right ventricular involvement?' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Grounded medical education response',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/RAGResponse' } } }
          },
          400: { description: 'Missing caseId or question' },
          404: { description: 'Case not found in database' }
        }
      }
    }
  }
};

module.exports = {
  swaggerUi,
  swaggerSpec
};
