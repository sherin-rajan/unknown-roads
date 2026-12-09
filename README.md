#**Unknown Roads**

##**Explore the places beyond the map.**

Unknown Roads is a full-stack travel assistance web application focused on discovering hidden destinations, exploring travel packages, and managing travel bookings, with a special focus on North East India.

##**Features**

Destination browsing and exploration.

Travel package discovery and management.

User authentication with role-based access.

Customer and student group bookings.

Teacher account verification.

Saved packages and notifications.

Customer reviews and ratings.

Manager dashboard for managing packages, bookings, guides, and users.

##**Tech Stack**

Frontend: React.js, Vite, CSS

Backend: Python, Django, Django REST Framework

Authentication: JWT

Database: SQLite

#**Installation and Setup**

##**Prerequisites**

Install the following before running the project:

Python

Node.js and npm

Git

**1. Clone the Repository**

git clone <your-repository-url>
cd "Unknown Roads"

**2. Backend Setup**

Navigate to the backend directory:

cd backend

Create a virtual environment:

python -m venv venv

Activate the virtual environment on Windows:

venv\Scripts\activate

Install the required packages:

python -m pip install -r requirements.txt

Create your local .env file using .env.example and configure the required environment variables.

Apply database migrations:

python manage.py migrate

Create a Django superuser:

python manage.py createsuperuser

Start the Django development server:

python manage.py runserver

Backend server:

http://127.0.0.1:8000/

**3. Frontend Setup**

Open another terminal and navigate to the frontend directory:

cd frontend

Install dependencies:

npm install

Start the development server:

npm run dev

Open the frontend using the URL displayed in the terminal, usually:

http://localhost:5173/

Running the Project

Run both servers simultaneously:

Backend: Django development server on port 8000.

Frontend: Vite development server on port 5173.

Make sure the backend environment configuration and frontend API configuration are set correctly.

Database

The project uses SQLite as its database.

Database migrations are managed through Django. Run the following command whenever new migrations need to be applied:

python manage.py migrate
