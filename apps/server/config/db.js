import mongoose from "mongoose";
import config from "./config.js";

const connectDb = async () => {
  config.ensureRuntimeConfig();
  const uri = config.mongoUri.replace("<db_password>", config.dbPass);
  await mongoose.connect(uri);
  console.log("DB conncection successful");
};

export default connectDb;
