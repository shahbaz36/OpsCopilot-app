import { User } from "../models/user.model";
import catchAsync from "../utils/catchAsync";
import mongoose from "mongoose";
// Dummy Protect route
export const protect = catchAsync(async (req, res, next) => {
  const TEST_ADMIN_ID = new mongoose.Types.ObjectId("66f100000000000000000001");
  console.log(TEST_ADMIN_ID);
  const user = await User.findById(TEST_ADMIN_ID);
  console.log("helloaad");

  console.log(user);
  if (!user) {
    res.status(401).json({
      success: false,
      error: "Unauthorized",
    });
  }

  req.user = user;
  next();
});
