const authorization = (permittedRoles) => (req, res, next) => {
  if (permittedRoles.includes(req.role)) return next();
  return res.status(403).json({ error: "You don't have access to this." });
};

export default authorization;
