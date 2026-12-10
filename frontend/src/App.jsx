import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import DestinationDetails from './pages/DestinationDetails'
import Register from './pages/Register'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import ManagerDashboard from './pages/ManagerDashboard/ManagerDashboard'
import TeacherDashboard from './pages/TeacherDashboard'
import ProtectedRoute from './components/ProtectedRoute'
import Profile from './pages/Profile/Profile'
import SavedPackages from './pages/SavedPackages'
import ChangePassword from './pages/ChangePassword/ChangePassword'
import Packages from './pages/Packages'
import PackageDetails from './pages/PackageDetails'
import BookingForm from './pages/BookingForm'
import MyBookings from './pages/MyBookings'
import BookingDetails from './pages/BookingDetails'
import MyReviews from './pages/MyReviews'
import Notifications from './pages/Notifications'
import MyEnquiries from './pages/MyEnquiries'
import Guides from './pages/Guides'
import GuideDetails from './pages/GuideDetails'
import MyGuideBookings from './pages/MyGuideBookings'
import ManagerPackages from './pages/manager/ManagerPackages'
import ManagerPackageForm from './pages/manager/ManagerPackageForm'
import ManagerPackageDetails from './pages/manager/ManagerPackageDetails'
import ManagerBookings from './pages/manager/ManagerBookings'
import ManagerBookingDetails from './pages/manager/ManagerBookingDetails'
import ManagerEnquiries from './pages/manager/ManagerEnquiries'
import ManagerEnquiryDetails from './pages/manager/ManagerEnquiryDetails'
import ManagerGuides from './pages/manager/ManagerGuides'
import ManagerGuideDetails from './pages/manager/ManagerGuideDetails'
import ManagerTeacherVerifications from './pages/manager/ManagerTeacherVerifications'
import ManagerReviews from './pages/manager/ManagerReviews'
import './App.css'
import './styles/packages.css'

function App() {
  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/destinations/:id" element={<DestinationDetails />} />
    <Route path="/packages" element={<Packages />} />
    <Route path="/packages/:id" element={<PackageDetails />} />
    <Route path="/guides" element={<Guides />} />
    <Route path="/guides/:id" element={<GuideDetails />} />
    <Route path="/register" element={<Register />} />
    <Route path="/login" element={<Login />} />

    <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/my-enquiries" element={<MyEnquiries />} />
      <Route path="/my-guide-bookings" element={<MyGuideBookings />} />
      <Route path="/saved-packages" element={<SavedPackages />} />
      <Route path="/favorites" element={<Navigate to="/saved-packages" replace />} />
      <Route path="/my-reviews" element={<MyReviews />} />
    </Route>

    <Route element={<ProtectedRoute allowedRoles={['customer', 'teacher']} />}>
      <Route path="/packages/:id/book" element={<BookingForm />} />
      <Route path="/my-bookings" element={<MyBookings />} />
      <Route path="/my-bookings/:id" element={<BookingDetails />} />
    </Route>

    <Route element={<ProtectedRoute allowedRoles={['manager']} />}>
      <Route path="/manager-dashboard" element={<ManagerDashboard />} />
      <Route path="/manager/packages" element={<ManagerPackages />} />
      <Route path="/manager/packages/new" element={<ManagerPackageForm />} />
      <Route path="/manager/packages/:id" element={<ManagerPackageDetails />} />
      <Route path="/manager/packages/:id/edit" element={<ManagerPackageForm />} />
      <Route path="/manager/bookings" element={<ManagerBookings />} />
      <Route path="/manager/bookings/:id" element={<ManagerBookingDetails />} />
      <Route path="/manager/enquiries" element={<ManagerEnquiries />} />
      <Route path="/manager/enquiries/:id" element={<ManagerEnquiryDetails />} />
      <Route path="/manager/guides" element={<ManagerGuides />} />
      <Route path="/manager/guides/:id" element={<ManagerGuideDetails />} />
      <Route path="/manager/teacher-verifications" element={<ManagerTeacherVerifications />} />
      <Route path="/manager/reviews" element={<ManagerReviews />} />
    </Route>

    <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
      <Route path="/teacher-dashboard" element={<TeacherDashboard />} />
      <Route path="/teacher/student-trips" element={<Packages />} />
    </Route>

    <Route element={<ProtectedRoute allowedRoles={['customer', 'manager', 'teacher']} />}>
      <Route path="/profile" element={<Profile />} />
      <Route path="/change-password" element={<ChangePassword />} />
      <Route path="/notifications" element={<Notifications />} />
    </Route>
  </Routes>
}
export default App
