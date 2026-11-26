import { User } from "../models/user.model";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import config from "../config/config";
import { promisify } from "node:util";

export const protect = catchAsync(async (req, res, next) => {
  // const TEST_ADMIN_ID = new mongoose.Types.ObjectId("66f100000000000000000001");

  const authToken = req.headers.authorization;
  if (!authToken || !authToken.startsWith("Bearer ")) {
    return next(
      new AppError("Unauthorized. Please login to access the content.", 401),
    );
  }
  const token = authToken.split(" ")[1];

  const decodedId = await promisify(jwt.verify)(token, config.jwtSecret);
  const extractedId = decodedId.id;

  const user = await User.findOne({ _id: extractedId });

  if (!user) return next(new AppError("The user no longer exists", 404));

  if (user.changesPasswordAfter(decodedId.iat))
    return next(
      new AppError("User recently changed password. Please log in again", 401),
    );

  req.user = user;
  next();
});

const signJwt = (id) =>
  jwt.sign({ id }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

export const signUp = catchAsync(async (req, res, next) => {
  const { email, password, confirmPassword, fullName } = req.body ?? {};

  if (!email || !password || !confirmPassword || !fullName)
    return next(new AppError("All fields are requrired to sign up!", 400));

  if (fullName.length < 3)
    return next(new AppError("Please enter your full name", 400));

  const newUser = await User.create({
    email: email,
    password: password,
    passwordConfirm: confirmPassword,
    fullName: fullName,
  });

  const id = newUser._id;

  const token = signJwt(id);

  res.status(200).json({
    success: true,
    token,
    data: { newUser },
  });
});

export const signIn = catchAsync(async (req, res, next) => {
  const { email, password } = req.body ?? {};

  if (!email || !password)
    return next(
      new AppError("Both email and password are required to log in!", 400),
    );

  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await user.comparePassword(password)))
    return next(new AppError("Incorrect email or password", 401));

  const updatedUser = await User.findByIdAndUpdate(user._id, {
    lastLoginAt: Date.now(),
  });

  const token = signJwt(user._id);

  return res.status(200).json({
    success: true,
    token,
  });
});

export const getMe = catchAsync(async (req, res, next) => {
  res.status(200).json({
    status: "success",
    data: {
      user: req.user,
    },
  });
});
