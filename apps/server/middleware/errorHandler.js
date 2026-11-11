import AppError from '../utils/AppError.js';

const handleCastError = (error) => new AppError(`Invalid ${error.path}: ${error.value}`, 400);

const handleDuplicateKeyError = (error) => {
  const field = Object.keys(error.keyValue || {})[0] || 'field';
  const value = error.keyValue?.[field];
  return new AppError(`${field} '${value}' already exists`, 409);
};

const handleValidationError = (error) => {
  const messages = Object.values(error.errors).map((item) => item.message);
  return new AppError(`Invalid input: ${messages.join('. ')}`, 400);
};

export default (err, req, res, next) => {
  let error = err;

  if (error.name === 'CastError') error = handleCastError(error);
  if (error.code === 11000) error = handleDuplicateKeyError(error);
  if (error.name === 'ValidationError') error = handleValidationError(error);
  if (error.name === 'JsonWebTokenError') error = new AppError('Invalid token. Please log in again.', 401);
  if (error.name === 'TokenExpiredError') error = new AppError('Your token has expired. Please log in again.', 401);

  const statusCode = error.statusCode || 500;
  const body = {
    status: error.status || 'error',
    message: error.isOperational ? error.message : 'Something went wrong',
  };

  if (process.env.NODE_ENV !== 'production' && !error.isOperational) {
    body.stack = error.stack;
  }

  if (!error.isOperational) console.error(error);
  res.status(statusCode).json(body);
};