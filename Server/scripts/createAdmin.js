#!/usr/bin/env node
const { config } = require("../config/env");
const { connectDB, disconnectDB, formatDbError } = require("../config/db");
const { createAdminAccount } = require("../services/adminService");
const {
  validateAdminProvisionInput,
} = require("../validators/authValidators");

function describeProvisionError(error) {
  if (error?.name === "ValidationError") {
    return "The admin account failed schema validation. No account was created.";
  }

  if (error?.code === 11000) {
    return "An admin account with this email already exists. No changes were made.";
  }

  return formatDbError(error);
}

async function runCreateAdmin() {
  const { errors, value } = validateAdminProvisionInput({
    email: config.adminEmail,
    password: config.adminPassword,
  });

  const configurationErrors = [...errors];

  if (!config.mongodbUri) {
    configurationErrors.push(
      "MONGODB_URI is required. Add it to Server/.env before running this script.",
    );
  } else if (!/^mongodb(\+srv)?:\/\//i.test(config.mongodbUri)) {
    configurationErrors.push(
      "MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme.",
    );
  }

  if (configurationErrors.length > 0) {
    console.error("[admin:create] Provisioning could not start:");
    for (const message of configurationErrors) {
      console.error(` - ${message}`);
    }
    return 1;
  }

  let connected = false;

  try {
    await connectDB(config.mongodbUri);
    connected = true;

    const result = await createAdminAccount({
      email: value.email,
      password: value.password,
    });

    if (!result.created) {
      console.error(
        `[admin:create] An admin account already exists for ${value.email}. No changes were made.`,
      );
      return 1;
    }

    console.log(`[admin:create] Admin account created for ${result.admin.email}.`);
    console.log(
      "[admin:create] The password was hashed with bcrypt and is not displayed.",
    );
    return 0;
  } catch (error) {
    console.error(`[admin:create] Failed: ${describeProvisionError(error)}`);
    return 1;
  } finally {
    if (connected) {
      try {
        await disconnectDB();
      } catch {
        console.error("[admin:create] Could not close the MongoDB connection cleanly.");
      }
    }
  }
}

if (require.main === module) {
  runCreateAdmin()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch(() => {
      console.error("[admin:create] Unexpected error. No changes were made.");
      process.exitCode = 1;
    });
}

module.exports = { runCreateAdmin };
