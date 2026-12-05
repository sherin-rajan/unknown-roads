export function getDashboardPath(role) {
  switch (role) {
    case 'manager':
      return '/manager-dashboard'
    case 'teacher':
      return '/teacher-dashboard'
    case 'admin':
      return '/'
    case 'customer':
    default:
      return '/dashboard'
  }
}
