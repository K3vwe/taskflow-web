
# TaskFlow — Full-Stack Containerized Todo Application

A production-minded, full-stack task management application designed to demonstrate how modern containerized applications are developed, tested, secured, deployed, monitored, and scaled in cloud environments.

This repository contains the frontend application built with Next.js, React, and Tailwind CSS.

While the user-facing domain is relatively simple, the underlying system emphasizes real-world engineering principles, including separation of concerns, containerization, infrastructure automation, security, and operational visibility.

TaskFlow is primarily a Cloud and DevOps engineering project rather than just a CRUD application.

---

## ✨ Features

The frontend's functional scope includes:

### User Experience

- Create, edit, complete, and delete todos.
- User-specific task management.
- Responsive interface across mobile, tablet, and desktop devices.
- Explicit loading, error, and empty states.
- Dark and light mode support.
- Optimistic UI updates for responsive interactions.

### Authentication & Authorization

- JWT-based user authentication.
- User registration and login.
- Protected application routes.
- Integration with the FastAPI authentication system.
- Explicit handling of authentication and authorization failures.
- User-specific data access enforced by the backend.

---

## 🧠 Architecture Overview

TaskFlow follows a multi-repository, containerized architecture in which the frontend, backend, and infrastructure components are independently maintained.

### Frontend

- Next.js and React.
- Tailwind CSS for responsive styling.
- REST API integration with the FastAPI backend.
- Environment-based application configuration.
- Reusable and maintainable UI components.
- Containerized using Docker.
- Independent application builds and deployments.

### Backend

- Python and FastAPI.
- RESTful API endpoints.
- Layered architecture with separation of concerns.
- JWT-based authentication and authorization.
- Stateless request processing.
- Containerized using Docker.

### Database

- PostgreSQL for persistent data storage.
- SQLAlchemy for database interaction.
- Alembic for database schema migrations.
- User-specific data ownership and isolation.
- Persistent Docker storage during local development.
- Amazon RDS as the target production database.

### System Overview


Client (Web Browser)
        │
        ▼
Frontend (Next.js)
        │
        │ REST API / JWT
        ▼
Backend (FastAPI)
        │
        │ SQLAlchemy
        ▼
Database (PostgreSQL)

The frontend handles presentation, user interactions, and client-side application state, while the backend manages business logic, authorization, and database operations.

---

## 📂 Project Repositories
| [taskflow-web](https://github.com/K3vwe/taskflow-web) | Frontend application and user experience |
| [taskflow-api](https://github.com/K3vwe/taskflow-api) | Backend API, authentication, and business logic |
| [taskflow-infra](https://github.com/K3vwe/taskflow-infra) | Infrastructure, orchestration, and deployment |

This structure promotes separation of concerns, independent development, maintainability, and reproducible application environments.

---

## ⚙️ Getting Started

### Prerequisites

- Git
- Node.js
- npm
- Docker and Docker Compose for containerized development

### 1. Clone the Repository

```bash
git clone https://github.com/K3vwe/taskflow-web.git
cd taskflow-web
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Public frontend environment variables must not contain sensitive credentials or application secrets.

### 4. Start the Development Server

```bash
npm run dev
```

The frontend is accessible at:

```text
http://localhost:3000
```

The FastAPI backend must be running for authentication and task management functionality.

For instructions on running the complete application stack using Docker Compose, refer to the [infrastructure repository](https://github.com/K3vwe/taskflow-infra).

---

## 🐳 Containerization

The frontend is containerized using Docker to provide consistent and reproducible application environments.

### Development

- Source code bind mounts.
- Hot reloading.
- Development-specific configuration.
- Docker Compose orchestration.

### Production

- Optimized application builds.
- Versioned Docker images.
- Immutable application containers.
- Production-specific configuration.
- No source code bind mounts.

Container orchestration and full-stack environment configuration are maintained in the infrastructure repository.

---

## 🔐 Security Design

Security is treated as a layered system rather than a standalone feature.

The frontend security design includes:

- JWT-based authentication.
- Protected application routes.
- Secure handling of authentication tokens.
- Client-side input validation.
- Explicit authentication and authorization error handling.
- Environment-based configuration.
- No hardcoded or committed secrets.
- HTTPS communication in production.

Backend authorization remains the authoritative mechanism for enforcing user-specific data access.

---

## 🚀 CI/CD & Deployment

The target production architecture uses Amazon ECS with AWS Fargate for container orchestration.

The planned CI/CD pipeline uses GitHub Actions to:

- Run linting and automated tests.
- Build and validate the frontend application.
- Build and version Docker images.
- Perform container security checks.
- Publish container images to Amazon ECR.
- Deploy approved container images to Amazon ECS.
- Verify deployment health and support rollbacks.

### Environments

- **Development** — Active application development.
- **Staging** — Integration and pre-production validation.
- **Production** — Stable, user-facing environment.

Cloud infrastructure, Terraform configurations, networking, monitoring, and deployment orchestration are maintained in `taskflow-infra`.

---

## 🛠️ Tech Stack

| Category | Technology |
|---|---|
| Frontend | Next.js, React, Tailwind CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Authentication | JWT |
| Containerization | Docker |
| Local Orchestration | Docker Compose |
| Cloud Platform | AWS |
| Cloud Orchestration | Amazon ECS, AWS Fargate |
| Container Registry | Amazon ECR |
| Infrastructure as Code | Terraform |
| CI/CD | GitHub Actions |
| Monitoring | Amazon CloudWatch |

---

## 🧭 Design Philosophy

This project intentionally prioritizes:

- Simplicity over unnecessary complexity.
- Separation of concerns over tightly coupled systems.
- Explicit behavior over implicit assumptions.
- Automation over manual processes.
- Observability over assumptions about system health.
- Security-conscious application development.
- Maintainability over feature accumulation.
- Measured scalability over premature optimization.

The goal is not to build a perfect application, but a realistic system that demonstrates sound engineering practices throughout its lifecycle.

---

## 📦 Future Enhancements

- Automated frontend and end-to-end testing.
- Improved accessibility.
- Application performance optimization.
- Real-time task updates.
- Shared lists and collaborative editing.
- Fine-grained role-based access control.

Additional functionality will be considered after the core application and deployment objectives have been completed.

---

## 📌 Project Purpose

TaskFlow extends beyond application functionality to explore the complete software engineering and delivery lifecycle.

The project provides a practical environment for understanding how full-stack applications are developed, containerized, tested, secured, deployed, monitored, and maintained.

Its primary purpose is to develop practical experience in Cloud Engineering, DevOps, application development, infrastructure automation, and production system operations.

The simplicity of the application domain allows greater emphasis on the engineering decisions and operational practices that support reliable software systems.

---

## 📄 License

MIT License.
