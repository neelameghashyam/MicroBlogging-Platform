import axios from "axios"

// The session lives in an httpOnly cookie, so every request sends credentials.
// X-Requested-With is required by the API's CSRF check.
export default axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:4999',
    withCredentials: true,
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
})
