// Logs the real error on the server and sends the client a message without internal details
export const serverError = (res, err, message = "Something went wrong. Please try again.") => {
  console.error(err);
  return res.status(500).json({ error: message });
};

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Optional ?page=&limit= paging. Without limit everything is returned, as before.
export const paging = (query, maxLimit = 50) => {
  if (query.limit === undefined) return null;
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), maxLimit);
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  return { limit, skip: (page - 1) * limit };
};
