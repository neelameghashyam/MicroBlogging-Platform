import axios from '../config/axios';

// The session cookie is sent automatically (see config/axios.js)
const options = { timeout: 15000 };

export const api = {
    get: (url, config) => axios.get(url, { ...options, ...config }),
    post: (url, body) => axios.post(url, body, options),
    put: (url, body = {}) => axios.put(url, body, options),
    delete: (url) => axios.delete(url, options),
};

export const getErrorMessage = (err, fallback) => {
    if (!err.response) return 'Could not reach the server. Check your connection and try again.';
    const { error, errors } = err.response.data || {};
    return (Array.isArray(errors) && errors[0]?.msg) || error || fallback;
};

// Turns the API's validation errors into { fieldName: message }
export const getFieldErrors = (err) => {
    const errors = err.response?.data?.errors;
    if (!Array.isArray(errors)) return {};
    return Object.fromEntries(errors.map(({ path, msg }) => [path, msg]).reverse());
};

export const fileUrl = (path) => (path ? axios.defaults.baseURL + encodeURI(path) : null);

export const PAGE_SIZE = 10;

// One page of posts, newest first. filters: { q, topic, sort }
export const fetchPostsPage = async (page, filters = {}) => {
    const params = { page, limit: PAGE_SIZE };
    if (filters.q) params.q = filters.q;
    if (filters.topic) params.topic = filters.topic;
    if (filters.sort) params.sort = filters.sort;
    return (await api.get('/api/post/all-posts', { params })).data;
};

// One page of posts from the people the user follows
export const fetchFeedPage = async (page) => (await api.get('/api/post/feed', { params: { page, limit: PAGE_SIZE } })).data;

export const fetchUserPosts = async (userId) => (await api.get(`/api/post/get-posts/${userId}`)).data;

export const fetchTopics = async (limit) => (await api.get('/api/post/topics', { params: { limit } })).data;
