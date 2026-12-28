import axios from "axios"

// By default the API runs on port 4999 of the address the page was opened on, so the login
// cookie works on both localhost and 127.0.0.1. Set VITE_API_URL when it lives elsewhere
// (an empty value means the same address as the page, for example behind one proxy).
const { protocol, hostname } = window.location;

// The session lives in an httpOnly cookie, so every request sends credentials.
// X-Requested-With is required by the API's CSRF check.
export default axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? `${protocol}//${hostname}:4999`,
    withCredentials: true,
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
})
