import AppError from "../utils/AppError.js";

export default (req, res, next) => {
  next(new AppError(`Cannot find ${req.method} ${req.originalUrl}`, 404));
};
