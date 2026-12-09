# Unknown Roads

**Explore the places beyond the map.**

Unknown Roads is a full-stack travel assistance web application focused on discovering hidden destinations, exploring travel packages, and managing travel bookings, with a special focus on North East India.

## Features

- Destination browsing and exploration.
- Travel package discovery and management.
- User authentication with role-based access.
- Customer and student group bookings.
- Teacher account verification.
- Saved packages and notifications.
- Customer reviews and ratings.
- Manager dashboard for managing packages, bookings, guides, and users.

## Tech Stack

- **Frontend:** React.js, Vite, CSS
- **Backend:** Python, Django, Django REST Framework
- **Authentication:** JWT
- **Database:** SQLite

## Setup

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

## Project Purpose

Developed as a full-stack project to demonstrate frontend development, REST API integration, authentication, database management, and travel booking workflows.

---

**Unknown Roads – Discover. Explore. Travel.**
