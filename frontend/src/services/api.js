import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// Auth
export const login = (email, password) =>
  api.post('/api/auth/login', { email, password })

export const register = (data) =>
  api.post('/api/auth/register', data)

export const getMe = () =>
  api.get('/api/auth/me')

// Users
export const getPendingUsers = () =>
  api.get('/api/users/pending')

export const updateUserStatus = (id, action) =>
  api.put(`/api/users/${id}/status`, { action })

export const getAllUsers = () =>
  api.get('/api/users/')

// Events
export const createEvent = (data) =>
  api.post('/api/events/', data)

export const getEvents = () =>
  api.get('/api/events/')

export const getEvent = (id) =>
  api.get(`/api/events/${id}`)

export const updateEvent = (id, data) =>
  api.put(`/api/events/${id}`, data)

export const assignOfficer = (eventId, userId) =>
  api.post(`/api/events/${eventId}/assign-officer`, { user_id: userId })

export const rsvpEvent = (eventId, rsvp_status) =>
  api.post(`/api/events/${eventId}/rsvp`, { rsvp_status })

export const getRsvp = (eventId) =>
  api.get(`/api/events/${eventId}/rsvp`)

export const getAttendees = (eventId) =>
  api.get(`/api/events/${eventId}/attendees`)

// Attendance
export const scanQr = (qr_code_string) =>
  api.post('/api/attendance/scan-qr', { qr_code_string })

export const manualAttendance = (event_id, identifier) =>
  api.post('/api/attendance/manual', { event_id, identifier })

export const exportAttendance = async (eventId) => {
  const response = await api.get(`/api/events/${eventId}/export-attendance`, {
    responseType: 'blob',
  })
  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `attendance-${eventId}.xlsx`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

// Analytics
export const getAnalyticsOverview = () =>
  api.get('/api/analytics/overview')

export default api
