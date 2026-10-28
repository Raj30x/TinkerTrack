<div align="center">

# 🔧 TinkerTrack

**Modern electronics lab inventory management for universities and research facilities**

[![Built with React](https://img.shields.io/badge/React-18+-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Powered by Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tests](https://img.shields.io/badge/tests-316%20passing-success)](./src/test)

*Track components, manage borrowing, and keep your lab organized—all in one place.*

[Features](#-features) • [Quick Start](#-quick-start) • [Tech Stack](#-tech-stack) • [Documentation](#-documentation)

</div>

---

## 🎯 What is TinkerTrack?

TinkerTrack is a full-stack web app that helps university labs manage their electronics inventory. Students can browse components and submit borrowing requests. Lab staff can track stock levels, approve loans, and monitor returns. Everything is logged automatically for accountability.

Built with modern web technologies and designed for real-world lab workflows.

## ✨ Features

### 📦 Inventory Management
- **Smart component catalog** with multi-field search (name, SKU, manufacturer, part number)
- **Real-time stock tracking** across storage locations
- **Low-stock alerts** and automatic threshold monitoring
- **Datasheet attachments** for technical specs

### 🔄 Borrowing Workflow
- **Student self-service requests** for multiple components
- **Staff approval pipeline** with project justification
- **Hardware checkout and return processing**
- **Partial returns** supported for multi-item loans

### 👥 Role-Based Access
- **Four role levels**: Student, Faculty, Lab Assistant, Admin
- **Permission-based UI** — users only see what they can access
- **Secure authorization** via PostgreSQL Row Level Security (RLS)

### 📊 Reports & Auditing
- **Complete transaction history** for compliance
- **Inventory reports** with export options
- **User activity tracking** and borrowing statistics

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ ([download](https://nodejs.org/))
- **npm** 9+
- **Supabase account** (free tier works fine)

### Installation

```bash
# Clone the repo
git clone https://github.com/Raj30x/TinkerTrack.git
cd TinkerTrack

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Windows users: Copy-Item .env.example .env
```

### Configuration

Open `.env` and add your Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

> 💡 **Find these values** in your Supabase project settings under API.

### Run Locally

```bash
npm run dev
```

Open [localhost:5173](http://localhost:5173) and you're good to go! 🎉

## 🛠️ Tech Stack

**Frontend**
- React 18 + TypeScript (strict mode)
- Vite for blazing-fast builds
- Tailwind CSS + shadcn/ui components
- TanStack Query for server state
- React Hook Form + Zod validation

**Backend**
- Supabase (PostgreSQL + Auth + Storage)
- Row Level Security for authorization
- Stored procedures for complex transactions
- Version-controlled SQL migrations

**Testing**
- Vitest (316 tests across 14 suites)
- React Testing Library
- ESLint + TypeScript strict checks

## 📂 Project Structure

```
src/
├── features/          # Feature modules (auth, inventory, borrowing, reports)
├── components/        # Reusable UI components
├── pages/            # Route-level page components
├── services/         # API service layer
├── hooks/            # Custom React hooks
├── types/            # TypeScript definitions
└── schemas/          # Zod validation schemas

supabase/
├── migrations/       # Database schema versions
└── tests/            # SQL test suites

docs/
├── architecture.md   # System design
├── database.md       # Schema reference
└── deployment.md     # Production guide
```

## 📜 Available Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build optimized production bundle |
| `npm run preview` | Preview production build locally |
| `npm test` | Run all tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint codebase with ESLint |
| `npm run typecheck` | Check TypeScript types |

## 📖 Documentation

- **[Architecture Overview](./docs/architecture.md)** — System design and component topology
- **[Database Schema](./docs/database.md)** — Tables, relationships, and state machines
- **[Deployment Guide](./docs/deployment.md)** — Production setup and configuration
- **[Engineering Guidelines](./docs/AGENTS.md)** — Development standards and conventions

## 🔒 Security

- All API access protected by PostgreSQL RLS policies
- Stored procedures run with `SECURITY DEFINER` and hardened search paths
- Client uses anonymous key — no secrets in frontend code
- Audit trail for all inventory transactions

**Never commit `.env` files or API keys to version control.**

## 🧪 Testing

Run the full test suite:

```bash
npm test
```

Tests cover:
- Component rendering and user interactions
- Authentication and authorization flows
- Inventory management operations
- Borrowing workflow state transitions
- Database-level security policies

## 🤝 Contributing

This is a private institutional project. For access or collaboration inquiries, please contact the repository owner.

## 📄 License

Proprietary — Internal use only.

---

<div align="center">

**Built with ❤️ for electronics labs everywhere**

</div>
