import { User } from "../models/user.model";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";
import jwt from "jsonwebtoken";
import config from "../config/config";
import { promisify } from "node:util";
import {
  consumeRefreshToken,
  createSession,
  issueTokenForSession,
  revokeSession,
  revokeSessionwithToken,
} from "../services/authSession.service";

const cookieOptions = {
  httpOnly: true,
  secure: config.env === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
  maxAge: config.redisTTLSeconds * 1000,
};
const clearCookieOptions = {
  httpOnly: true,
  secure: config.env === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
};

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

  const accessToken = signJwt(id);
  const sessionId = await createSession(newUser._id);
  const refreshToken = await issueTokenForSession(newUser._id, sessionId);

  newUser.password = undefined;

  res.cookie("refreshToken", refreshToken, cookieOptions).status(201).json({
    success: true,
    accessToken,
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

  const accessToken = signJwt(user._id);
  const sessionId = await createSession(user._id);
  const refreshToken = await issueTokenForSession(user._id, sessionId);

  return res
    .cookie("refreshToken", refreshToken, cookieOptions)
    .status(200)
    .json({
      success: true,
      accessToken,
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

export const refresh = catchAsync(async (req, res) => {
  const result = await consumeRefreshToken(req.cookies?.refreshToken);

  if (!result.valid)
    return res
      .clearCookie("refreshToken", clearCookieOptions)
      .status(401)
      .json({ success: false, error: result.reason });

  const user = await User.findById(result.userId);

  if (!user) {
    await revokeSession(result.sessionId, result.userId);
    return res
      .clearCookie("refreshToken", clearCookieOptions)
      .status(401)
      .json({ success: false, error: "USER_NOT_FOUND" });
  }

  const passwordChanged = user.changesPasswordAfter(
    Math.floor(result.createdAt / 1000),
  );

  if (passwordChanged) {
    await revokeSession(result.sessionId, result.userId);
    return res
      .clearCookie("refreshToken", clearCookieOptions)
      .status(401)
      .json({ success: false, error: "PASSWORD_CHANGED" });
  }

  const newRefreshToken = await issueTokenForSession(
    user._id,
    result.sessionId,
  );
  const accessToken = signJwt(user._id);

  res.cookie("refreshToken", newRefreshToken, cookieOptions).status(200).json({
    success: true,
    accessToken,
  });
});

export const signOut = catchAsync(async (req, res) => {
  const refToken = req.cookies?.refreshToken;
  await revokeSessionwithToken(refToken);

  return res
    .clearCookie("refreshToken", clearCookieOptions)
    .status(200)
    .json({ success: true });
});
