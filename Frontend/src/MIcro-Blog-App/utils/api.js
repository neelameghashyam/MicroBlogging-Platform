import axios from '../config/axios';

// Some follow requests never get a reply from the server, so always set a limit
const withAuth = () => ({
    headers: { Authorization: localStorage.getItem('token') },
    timeout: 15000,
});

export const api = {
    get: (url) => axios.get(url, withAuth()),
    post: (url, body) => axios.post(url, body, withAuth()),
    put: (url, body = {}) => axios.put(url, body, withAuth()),
    delete: (url) => axios.delete(url, withAuth()),
};

export const getErrorMessage = (err, fallback) => {
    if (!err.response) return 'Could not reach the server. Check your connection and try again.';
    const { error, errors } = err.response.data || {};
    return errors?.[0]?.msg || error || fallback;
};

// Turns the API's validation errors into { fieldName: message }
export const getFieldErrors = (err) => {
    const errors = err.response?.data?.errors;
    if (!Array.isArray(errors)) return {};
    return Object.fromEntries(errors.map(({ path, msg }) => [path, msg]).reverse());
};

export const fileUrl = (path) => (path ? axios.defaults.baseURL + encodeURI(path) : null);

// The API answers 404 when there are no posts
const postsOrEmpty = async (url) => {
    try {
        return (await api.get(url)).data;
    } catch (err) {
        if (err.response?.status === 404) return [];
        throw err;
    }
};

export const fetchAllPosts = () => postsOrEmpty('/api/post/all-posts');
export const fetchUserPosts = (userId) => postsOrEmpty(`/api/post/get-posts/${userId}`);
export const fetchPostsByUsers = async (userIds) => (await Promise.all(userIds.map(fetchUserPosts))).flat();
