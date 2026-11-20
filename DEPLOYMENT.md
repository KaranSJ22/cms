# ISRO Canteen Management System (CMS) — Enterprise Deployment Guide

This guide is designed for **Enterprise IT, Infrastructure, and Systems Administration teams** responsible for deploying and maintaining the CMS platform directly on **Rocky Linux / RHEL bare-metal or virtual servers (No Docker required)**.

---

## 1. Architecture Overview (Native Deployment)

On the production server, the application runs natively as standard Linux system services:

```
                              ┌─────────────────────────────────────────────────────────┐
                              │            Rocky Linux / RHEL Enterprise Server         │
                              │                                                         │
   Intranet Client Browser    │   ┌─────────────────────────────────────────────────┐   │
   http://canteen.isro.local ─┼──►│  Nginx Web Server & Reverse Proxy (Port 80)     │   │
                              │   │  Serves /var/www/cms/frontend (React SPA)       │   │
                              │   └──────────────────────┬──────────────────────────┘   │
                              │                          │ (Localhost Loopback)         │
                              │                          ▼                              │
                              │   ┌─────────────────────────────────────────────────┐   │
                              │   │  Express Node.js 20 Backend (Port 8080)         │   │
                              │   │  Service: cms-backend.service | High File Limits│   │
                              │   └──────────────────────┬──────────────────────────┘   │
                              │                          │ (Local Socket / Port 3306)   │
                              │                          ▼                              │
                              │   ┌─────────────────────────────────────────────────┐   │
                              │   │  MySQL 8.0 Enterprise Database                  │   │
                              │   │  Service: mysqld.service                        │   │
                              │   └─────────────────────────────────────────────────┘   │
                              └─────────────────────────────────────────────────────────┘
```

* **Zero Port Sprawl**: Users access only port `80` (or `443`). Backend port `8080` listens only on `127.0.0.1` and is never exposed to the intranet.
* **Native Systemd Service**: The backend is managed directly by Linux `systemd` (`cms-backend.service`), ensuring automatic restart on crashes and auto-start on server reboot.
* **Persistent Daily Logging**: Compressed daily rotation (`cms-app-YYYY-MM-DD.log.gz`) to `/opt/cms/logs` with 30-day automatic retention.
* **SELinux & Firewalld Ready**: Fully compliant with enterprise security policies (no disabling of SELinux or Firewalld).

---

## 2. Infrastructure Prerequisites

| Requirement | Specification |
| :--- | :--- |
| **Operating System** | Rocky Linux 8/9, RHEL 8/9, or AlmaLinux 8/9 |
| **Hardware** | Minimum 4 CPU Cores, 8 GB RAM, 50 GB SSD |
| **Packages Installed** | Node.js `20.x LTS`, Nginx `1.20+`, MySQL Server `8.0+` |
| **Network & Firewall** | Inbound TCP Port `80` allowed in `firewalld` |
| **Intranet DNS** | An `A` Record mapping your intranet hostname (e.g. `canteen.isro.local`) to the server LAN IP |

---

## 3. Native Turnkey Deployment (Single Command)

### Step 1: Copy Project to Server
Clone or copy the project into the server:
```bash
git clone <repository_url> /opt/cms-src
cd /opt/cms-src
```

### Step 2: Configure Environment Variables
Copy and customize the environment file:
```bash
cp .env.example backend/.env
nano backend/.env
```
Ensure your database credentials and intranet domain are set:
```ini
NODE_ENV=production
PORT=8080
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=cms_app
DB_PASSWORD=StrongPassword@123
DB_NAME=CMS_DB
FRONTEND_URL=http://canteen.isro.local,http://localhost,http://127.0.0.1
JWT_SECRET=isro_cms_secure_jwt_secret_production_key_change_me_2026
```

### Step 3: Run the Native Deployment Script
Execute the deployment script with root privileges:
```bash
chmod +x deploy-rocky.sh
sudo ./deploy-rocky.sh
```

**What `deploy-rocky.sh` automatically performs:**
1. **Dependency Verification**: Verifies Node.js 20, Nginx, and MySQL; installs missing packages via `dnf`.
2. **SELinux Configuration**: Runs `setsebool -P httpd_can_network_connect 1` so Nginx can reverse proxy to port 8080 without SELinux denial.
3. **Firewalld Configuration**: Opens HTTP port 80 permanently in `firewalld`.
4. **Backend Setup**: Installs production npm packages, initializes the database schema, installs `/etc/systemd/system/cms-backend.service`, and enables it on boot.
5. **Frontend Build**: Compiles the React Vite SPA and deploys static assets to `/var/www/cms/frontend` with correct SELinux context (`httpd_sys_content_t`).
6. **Nginx Setup**: Deploys `/etc/nginx/conf.d/cms.conf`, tests configuration syntax, and reloads Nginx.
7. **Health Verification**: Polls `http://127.0.0.1/health` until the system reports online.

---

## 4. Operational Runbook & Service Management

Enterprise administrators manage the application using standard Linux commands:

### A. Backend Service Control (Systemd)
```bash
# Check status of the API server
sudo systemctl status cms-backend

# Restart API server (zero downtime build upgrade)
sudo systemctl restart cms-backend

# Stop API server
sudo systemctl stop cms-backend
```

### B. View Real-Time Application Logs
```bash
# View live backend systemd logs (stdout/stderr)
sudo journalctl -u cms-backend -f

# View daily rotated production application logs on disk
tail -f /opt/cms/logs/cms-app.log
```

### C. Nginx Web Server Control
```bash
# Test Nginx configuration after editing cms.conf
sudo nginx -t

# Reload Nginx without dropping active connections
sudo systemctl reload nginx
```

### D. MySQL Database Backups
Create an immediate compressed backup of the `CMS_DB` schema, tables, and stored procedures:
```bash
sudo mysqldump -u root -p --single-transaction --routines --triggers --events CMS_DB | gzip > /opt/cms/backups/cms_db_$(date +%F).sql.gz
```

---

## 5. Local Development (For Developers Using Docker)

If you are developing locally on a developer laptop (Windows/macOS) and want to use Docker:
* Refer to `deploy.ps1` (for Windows) or `deploy.sh` (for Docker).
* Run: `docker compose up -d`
* This keeps your local development environment fully isolated without affecting the production bare-metal deployment.
