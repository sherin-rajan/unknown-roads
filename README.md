
# Unknown Roads

Unknown Roads is a full-stack travel assistance web application focused on exploring the hidden gems of Northeast India.

The platform helps users discover destinations, explore travel packages, find local guides, and book trips. It also provides management features for travel managers and a dedicated dashboard for teachers to manage student trips.

## Features

### Customer
- User registration and login.
- Browse and explore travel destinations.
- View available travel packages.
- Search and explore tour guides.
- Book travel packages and guides.
- Manage bookings.
- Submit reviews and ratings.
- Save favourite destinations.
- View notifications.
- Manage profile and change password.

### Manager
- Manager dashboard with statistics.
- Manage destinations and travel packages.
- Manage tour guides.
- View and manage customer bookings.
- Manage customer enquiries.
- Review and approve teacher applications.
- Manage notifications.

### Teacher
- Teacher account registration and verification.
- Dedicated institute dashboard.
- Access student-specific travel packages.
- Manage student trip bookings.

## Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- HTML
- CSS

### Backend
- Python
- Django
- Django REST Framework
- Simple JWT Authentication

### Database
- SQLite


## Installation and Setup

Follow these steps to run the project on your local computer.

### Prerequisites

Install the following before starting:

- Python
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/sherin-rajan/unknown-roads.git
```

Move into the project folder:

```bash
cd unknown-roads
```

### 2. Backend Setup

Open a terminal and move into the backend folder:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install the required Python packages:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` folder if the Django settings use environment variables.

Example:

```env
SECRET_KEY=your-own-secret-key
DEBUG=True
```

Generate a new Django secret key using:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Copy the generated key into your `.env` file.

Add any other environment variables required by your Django settings.

**Important:** Never upload your actual `.env` file or secret key to GitHub.

### 4. Database Setup

Unknown Roads uses SQLite.

Run database migrations:

```bash
python manage.py migrate
```

Create a Django superuser:

```bash
python manage.py createsuperuser
```

Start the Django development server:

```bash
python manage.py runserver
```

Backend server:

http://127.0.0.1:8000/

### 5. Frontend Setup

Open another terminal.

Move into the frontend folder:

```bash
cd frontend
```

Install frontend dependencies:

```bash
npm install
```

If the frontend uses environment variables, create a `.env` file inside the frontend folder.

Example:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Use the variable name expected by the project's API configuration.

Start the frontend development server:

```bash
npm run dev
```

Frontend application:

http://localhost:5173/

## Running the Project

To run the complete application, keep both servers running:

1. Start the Django backend using `python manage.py runserver`.
2. Start the React frontend using `npm run dev`.
3. Open http://localhost:5173/ in your browser.

## Notes

- The backend and frontend must both be running to use the application.
- A new SQLite database will be created when migrations are applied if no database file is provided.
- Migrations create database tables but do not automatically add sample destinations, packages, users, or other project data.
- Uploaded media files must also be provided separately if they are not included in the repository.
- Use your own environment variables and credentials when setting up the project.
