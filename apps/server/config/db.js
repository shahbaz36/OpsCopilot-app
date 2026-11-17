import mongoose from "mongoose";
import config from "./config.js";

const connectDb = async () => {
  config.ensureRuntimeConfig();
  const uri = config.mongoUri.replace("<db_password>", config.dbPass);
  await mongoose.connect(uri, {
    dbName: config.dbName,
  });
  console.log(`DB conncection successful: ${config.dbName}`);
};

export default connectDb;
