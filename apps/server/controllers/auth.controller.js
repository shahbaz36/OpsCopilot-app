import { User } from "../models/user.model";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import config from "../config/config";

// Dummy Protect route
export const protect = catchAsync(async (req, res, next) => {
  const TEST_ADMIN_ID = new mongoose.Types.ObjectId("66f100000000000000000001");
  // console.log(TEST_ADMIN_ID);
  const user = await User.findById(TEST_ADMIN_ID);

  // console.log(user);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized",
    });
  }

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

  const token = signJwt(user._id);

  res.status(200).json({
    success: true,
    token,
  });
});
