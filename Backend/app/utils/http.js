// Logs the real error on the server and sends the client a message without internal details
export const serverError = (res, err, message = "Something went wrong. Please try again.") => {
  console.error(err);
  return res.status(500).json({ error: message });
};

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const whole = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

// Every list is paged: ?limit= (at most 50, which is also the default) with ?skip= or ?page=
export const paging = (query, maxLimit = 50) => {
  const limit = Math.min(Math.max(whole(query.limit, maxLimit), 1), maxLimit);
  const skip = query.skip !== undefined ? whole(query.skip, 0) : (Math.max(whole(query.page, 1), 1) - 1) * limit;
  return { limit, skip: Math.min(Math.max(skip, 0), 1_000_000) };
};

// Case-insensitive "contains" for a search box value, or null when nothing was typed
export const searchTerm = (q) =>
  typeof q === "string" && q.trim() ? new RegExp(escapeRegex(q.trim().slice(0, 100)), "i") : null;
