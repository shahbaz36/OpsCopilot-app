export const requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    const userRole = req.membership?.role;

    if (!userRole || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: `Action requires one of the following roles: ${allowedRoles.join(", ")}`,
        },
      });
    }

    next();
  };
};
