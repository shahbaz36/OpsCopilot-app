import mongoose from "mongoose";
import config from "./config.js";

const connectDb = async () => {
  config.ensureRuntimeConfig();
  await mongoose.connect(config.mongoUri);
  console.log("DB conncection successful");
};

export default connectDb;
