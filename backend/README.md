# CampusCare backend setup

Run these commands in PowerShell from the repository root. Node.js 20 or newer, npm 10 or newer, and Git are required. Install Docker Desktop for the recommended database setup. On Windows, install it from [Docker's official Windows instructions](https://docs.docker.com/desktop/setup/install/windows-install/); on macOS, use [Docker's official Mac instructions](https://docs.docker.com/desktop/setup/install/mac-install/). Start Docker Desktop before `npm run db:up`.

## 1. Configure the root environment file

```powershell
Copy-Item .env.example .env
```

In the root `.env`, set the database entries exactly as follows:

```dotenv
POSTGRES_USER=campuscare
POSTGRES_PASSWORD=campuscare_dev_password
POSTGRES_DB=unisync
POSTGRES_PORT=5432
DATABASE_URL=postgresql://campuscare:campuscare_dev_password@localhost:5432/unisync?schema=public
PORT=4000
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
LOG_LEVEL=info
BCRYPT_COST=12
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=7
```

Generate the two secrets separately:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the first result after `JWT_ACCESS_SECRET=` and the second after `JWT_REFRESH_SECRET=`. Keep each value private.

## 2. Install and start

```powershell
npm run install:all
npm run db:up
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run dev:backend
```

In a second PowerShell window, verify the API:

```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health
Invoke-RestMethod http://localhost:4000/api/v1/ready
```

Both commands should return JSON and succeed with HTTP 200. Seeded demo accounts use `Password@123` and must remain local development accounts.

## 3. PostgreSQL without Docker (Windows)

Install PostgreSQL 16 using the [PostgreSQL Windows installer page](https://www.postgresql.org/download/windows/). During installation, set a password for the built-in `postgres` user and include Command Line Tools. Open SQL Shell (psql) or PowerShell with `psql` on PATH, connect as `postgres`, then run:

```sql
CREATE ROLE campuscare WITH LOGIN PASSWORD 'campuscare_dev_password';
CREATE DATABASE unisync OWNER campuscare;
```

Use this exact root `.env` value: `DATABASE_URL=postgresql://campuscare:campuscare_dev_password@localhost:5432/unisync?schema=public`. Leave the other PostgreSQL variables from section 1 in place. Skip `npm run db:up`; run the remaining generate, migrate, seed, and development commands in section 2.

The migration enables `pgcrypto` and `citext`, creates all application tables, and adds the sequence based display numbers and the active department task uniqueness rule.
