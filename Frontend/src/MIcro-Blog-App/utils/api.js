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

// Lists are fetched one page at a time: "skip" is how many items are already shown.
// Filters without a value are left out.
const getPage = (url, skip, filters = {}) => {
    const used = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    return api.get(url, { params: { ...used, skip, limit: PAGE_SIZE } });
};

// filters: { q, topic, sort }
export const fetchPosts = async (skip, filters) => (await getPage('/api/post/all-posts', skip, filters)).data;

// Posts from the people the user follows
export const fetchFeed = async (skip) => (await getPage('/api/post/feed', skip)).data;

export const fetchUserPosts = async (skip, userId) => (await getPage(`/api/post/get-posts/${userId}`, skip)).data;

export const fetchPost = async (id) => (await api.get(`/api/post/get/${id}`)).data;

export const fetchSavedPosts = async (skip) => (await getPage('/api/post/saved', skip)).data;

export const fetchProfile = async (userId) => (await api.get(`/api/profile/get/${userId}`)).data;

// The API answers 404 for something that is gone and 400 for an id that can't exist
export const isMissing = (err) => [400, 404].includes(err.response?.status);

// { posts, likes, comments } over all of the user's own posts
export const fetchPostStats = async () => (await api.get('/api/post/stats')).data;

export const fetchTopics = async (limit) => (await api.get('/api/post/topics', { params: { limit } })).data;

// filters: { q, relation: 'followers' | 'following' | 'suggested' }
export const fetchPeople = async (skip, filters) => (await getPage('/api/profiles', skip, filters)).data;

export const fetchNames = async (ids) => (await api.get('/api/profiles/lookup', { params: { ids: ids.join(',') } })).data;

// filters: { q }. total counts every match, not just this page.
export const fetchUsers = async (skip, filters) => {
    const response = await getPage('/api/user/list', skip, filters);
    return { users: response.data, total: Number(response.headers['x-total-count']) };
};
