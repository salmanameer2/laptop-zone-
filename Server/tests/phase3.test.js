const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.PORT = "5000";
process.env.MONGODB_URI = "mongodb://127.0.0.1:1/laptop_zone_test";
process.env.JWT_SECRET = "phase3-test-only-jwt-secret-0123456789abcdef";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD = "StrongPass123";

const serverRoot = path.resolve(__dirname, "..");
const { app } = require("../server");
const Admin = require("../models/Admin");
const db = require("../config/db");
const { createAdminAccount } = require("../services/adminService");
const {
  validateAdminProvisionInput,
} = require("../validators/authValidators");

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_ISSUER = "laptop-zone-api";
const TOKEN_AUDIENCE = "laptop-zone-admin";

let httpServer;
let baseUrl;

before(async () => {
  httpServer = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
});

after(async () => {
  await new Promise((resolve) => httpServer.close(resolve));
});

function mockQueryResult(result) {
  return () => {
    const query = {
      select() {
        return query;
      },
      lean: async () => result,
    };
    return query;
  };
}

async function withPatched(target, key, replacement, callback) {
  const original = target[key];
  target[key] = replacement;
  try {
    return await callback();
  } finally {
    target[key] = original;
  }
}

async function postJson(pathname, body, headers = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  return { response, json };
}

test("GET /api/health returns a simple running response", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.status, "ok");
  assert.match(body.message, /running/i);
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
});

test("unknown routes return a JSON 404", async () => {
  const response = await fetch(`${baseUrl}/api/does-not-exist`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.match(body.message, /Route not found/);
});

test("CORS allows the configured origin and rejects unknown origins", async () => {
  const allowed = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "http://localhost:5173" },
  });
  assert.equal(allowed.status, 200);
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    "http://localhost:5173",
  );

  const blocked = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "http://untrusted.example" },
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
});

test("POST /api/auth/login validates missing and malformed input", async () => {
  const missing = await postJson("/api/auth/login", {});
  assert.equal(missing.response.status, 400);
  assert.equal(missing.json.success, false);
  assert.ok(missing.json.errors.includes("Email is required."));
  assert.ok(missing.json.errors.includes("Password is required."));
  assert.equal(missing.response.headers.get("cache-control"), "no-store");

  const malformed = await postJson("/api/auth/login", {
    email: "not-an-email",
    password: "whatever123",
  });
  assert.equal(malformed.response.status, 400);
  assert.ok(malformed.json.errors.includes("A valid email address is required."));
});

test("malformed JSON returns a safe 400 error", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.equal(body.message, "Malformed JSON request body.");
});

test("POST /api/auth/login returns a JWT and safe admin profile", async () => {
  const password = "CorrectPass123";
  const passwordHash = await bcrypt.hash(password, 4);
  const adminId = new mongoose.Types.ObjectId();
  const adminDoc = {
    _id: adminId,
    name: "Test Admin",
    email: "admin@example.com",
    passwordHash,
    role: "admin",
    isActive: true,
  };

  await withPatched(Admin, "findOne", mockQueryResult(adminDoc), async () => {
    const { response, json } = await postJson("/api/auth/login", {
      email: "  ADMIN@Example.com ",
      password,
    });

    assert.equal(response.status, 200);
    assert.equal(json.success, true);
    assert.equal(json.tokenType, "Bearer");
    assert.equal(json.expiresIn, "1h");
    assert.equal(json.admin.id, String(adminId));
    assert.equal(json.admin.email, "admin@example.com");
    assert.equal(json.admin.role, "admin");
    assert.equal("passwordHash" in json.admin, false);
    assert.equal("isActive" in json.admin, false);

    const serialized = JSON.stringify(json);
    assert.ok(!serialized.includes(password));
    assert.ok(!serialized.includes(passwordHash));
    assert.ok(!serialized.toLowerCase().includes("passwordhash"));

    const decoded = jwt.verify(json.token, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    assert.equal(decoded.sub, String(adminId));
    assert.equal(decoded.role, "admin");
  });
});

test("invalid credentials use one generic error for wrong password, unknown email, and inactive admin", async () => {
  const password = "CorrectPass123";
  const passwordHash = await bcrypt.hash(password, 4);

  await withPatched(
    Admin,
    "findOne",
    mockQueryResult({
      _id: new mongoose.Types.ObjectId(),
      email: "admin@example.com",
      passwordHash,
      role: "admin",
      isActive: true,
    }),
    async () => {
      const { response, json } = await postJson("/api/auth/login", {
        email: "admin@example.com",
        password: "WrongPass123",
      });
      assert.equal(response.status, 401);
      assert.equal(json.message, "Invalid email or password.");
      assert.equal("token" in json, false);
      assert.ok(!JSON.stringify(json).includes(passwordHash));
    },
  );

  await withPatched(Admin, "findOne", mockQueryResult(null), async () => {
    const { response, json } = await postJson("/api/auth/login", {
      email: "nobody@example.com",
      password: "SomePass123",
    });
    assert.equal(response.status, 401);
    assert.equal(json.message, "Invalid email or password.");
  });

  await withPatched(
    Admin,
    "findOne",
    mockQueryResult({
      _id: new mongoose.Types.ObjectId(),
      email: "disabled@example.com",
      passwordHash,
      role: "admin",
      isActive: false,
    }),
    async () => {
      const { response, json } = await postJson("/api/auth/login", {
        email: "disabled@example.com",
        password,
      });
      assert.equal(response.status, 401);
      assert.equal(json.message, "Invalid email or password.");
    },
  );
});

test("login is rate limited after repeated attempts", async () => {
  const email = `ratelimit-${Date.now()}@example.com`;
  let lastResponse;

  for (let attempt = 1; attempt <= 11; attempt += 1) {
    lastResponse = await postJson("/api/auth/login", {
      email,
      password: "",
    });
    if (attempt <= 10) {
      assert.equal(lastResponse.response.status, 400);
    }
  }

  assert.equal(lastResponse.response.status, 429);
  assert.equal(lastResponse.json.success, false);
  assert.match(lastResponse.json.message, /Too many login attempts/);
  assert.ok(Number(lastResponse.response.headers.get("retry-after")) >= 1);
});

test("GET /api/auth/me rejects missing, malformed, invalid, and expired tokens", async () => {
  const noToken = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(noToken.status, 401);
  assert.equal(noToken.headers.get("www-authenticate"), "Bearer");
  assert.equal((await noToken.json()).message, "Authentication required.");

  const malformed = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: "Basic abc123" },
  });
  assert.equal(malformed.status, 401);
  assert.equal((await malformed.json()).message, "Invalid authentication token.");

  const invalid = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: "Bearer not.a.real.token" },
  });
  assert.equal(invalid.status, 401);
  assert.equal((await invalid.json()).message, "Invalid authentication token.");

  const wrongSecretToken = jwt.sign(
    { role: "admin" },
    "some-other-secret-that-is-long-enough-123456",
    {
      algorithm: "HS256",
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      subject: String(new mongoose.Types.ObjectId()),
      expiresIn: "10m",
    },
  );
  const wrongSecret = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${wrongSecretToken}` },
  });
  assert.equal(wrongSecret.status, 401);
  assert.equal((await wrongSecret.json()).message, "Invalid authentication token.");

  const expiredToken = jwt.sign(
    { role: "admin" },
    JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      subject: String(new mongoose.Types.ObjectId()),
      expiresIn: -10,
    },
  );
  const expired = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${expiredToken}` },
  });
  assert.equal(expired.status, 401);
  assert.equal(
    (await expired.json()).message,
    "Session has expired. Please log in again.",
  );
});

test("GET /api/auth/me rejects a valid token for a missing admin", async () => {
  const adminId = String(new mongoose.Types.ObjectId());
  const token = jwt.sign({ role: "admin" }, JWT_SECRET, {
    algorithm: "HS256",
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    subject: adminId,
    expiresIn: "10m",
  });

  await withPatched(Admin, "findOne", mockQueryResult(null), async () => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.message, "Authentication failed. Please log in again.");
  });
});

test("GET /api/auth/me returns the safe admin profile for a valid token", async () => {
  const adminId = new mongoose.Types.ObjectId();
  const token = jwt.sign({ role: "admin" }, JWT_SECRET, {
    algorithm: "HS256",
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    subject: String(adminId),
    expiresIn: "10m",
  });

  const activeAdmin = {
    _id: adminId,
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
  };

  await withPatched(Admin, "findOne", mockQueryResult(activeAdmin), async () => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(body.admin, {
      id: String(adminId),
      name: "Test Admin",
      email: "admin@example.com",
      role: "admin",
    });
    assert.ok(!JSON.stringify(body).includes("passwordHash"));
  });
});

test("POST /api/auth/logout acknowledges stateless logout", async () => {
  const { response, json } = await postJson("/api/auth/logout", {});
  assert.equal(response.status, 200);
  assert.equal(json.success, true);
  assert.match(json.message, /discard/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("Admin schema serialization never exposes passwordHash", () => {
  const admin = new Admin({
    name: "Serialization Test",
    email: "serialize@example.com",
    passwordHash: "$2b$12$examplehashvalueexamplehashvalueexamplehashvalueexamplehashva",
  });

  assert.equal("passwordHash" in admin.toJSON(), false);
  assert.equal("passwordHash" in admin.toObject(), false);
  assert.equal("passwordHash" in admin.toObject({ transform: false }), true);
});

test("admin provisioning validation enforces email and password policy without echoing secrets", () => {
  const missing = validateAdminProvisionInput({});
  assert.ok(missing.errors.includes("ADMIN_EMAIL is required."));
  assert.ok(missing.errors.includes("ADMIN_PASSWORD is required."));

  const weak = validateAdminProvisionInput({
    email: "admin@example.com",
    password: "secret",
  });
  assert.ok(weak.errors.some((message) => message.includes("at least 8")));
  assert.ok(!weak.errors.join(" ").includes("secret"));

  const valid = validateAdminProvisionInput({
    email: " New.Admin@Example.com ",
    password: "StrongPass123",
  });
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.email, "new.admin@example.com");
});

test("createAdminAccount rejects duplicates without creating another admin", async () => {
  let createCalled = false;

  await withPatched(
    Admin,
    "findOne",
    mockQueryResult({ _id: new mongoose.Types.ObjectId() }),
    async () => {
      await withPatched(
        Admin,
        "create",
        async () => {
          createCalled = true;
          throw new Error("should not be called");
        },
        async () => {
          const result = await createAdminAccount({
            email: "admin@example.com",
            password: "StrongPass123",
          });
          assert.deepEqual(result, { created: false, reason: "exists" });
        },
      );
    },
  );

  assert.equal(createCalled, false);
});

test("createAdminAccount hashes the password with bcrypt before storing it", async () => {
  const password = "StrongPass123";
  let storedDocument;

  await withPatched(Admin, "findOne", mockQueryResult(null), async () => {
    await withPatched(
      Admin,
      "create",
      async (document) => {
        storedDocument = document;
        return {
          _id: new mongoose.Types.ObjectId(),
          ...document,
          name: "Administrator",
        };
      },
      async () => {
        const result = await createAdminAccount({
          email: "  NEW.Admin@Example.com ",
          password,
        });

        assert.equal(result.created, true);
        assert.equal(result.admin.email, "new.admin@example.com");
        assert.equal("passwordHash" in result.admin, false);
        assert.ok(!JSON.stringify(result).includes(password));
      },
    );
  });

  assert.equal(storedDocument.email, "new.admin@example.com");
  assert.notEqual(storedDocument.passwordHash, password);
  assert.match(storedDocument.passwordHash, /^\$2[aby]\$\d{2}\$/);
  assert.equal(
    await bcrypt.compare(password, storedDocument.passwordHash),
    true,
  );
  assert.ok(!JSON.stringify(storedDocument).includes(password));
});

test("createAdmin script refuses to run without provisioning environment variables", () => {
  const result = spawnSync(process.execPath, ["scripts/createAdmin.js"], {
    cwd: serverRoot,
    env: {
      ...process.env,
      MONGODB_URI: "",
      ADMIN_EMAIL: "",
      ADMIN_PASSWORD: "",
    },
    encoding: "utf8",
  });

  const output = `${result.stdout}\n${result.stderr}`;
  assert.equal(result.status, 1);
  assert.match(output, /ADMIN_EMAIL is required/);
  assert.match(output, /ADMIN_PASSWORD is required/);
  assert.match(output, /MONGODB_URI is required/);
  assert.ok(!output.includes("StrongPass123"));
});

test("createAdmin script rejects weak passwords without printing them", () => {
  const result = spawnSync(process.execPath, ["scripts/createAdmin.js"], {
    cwd: serverRoot,
    env: {
      ...process.env,
      MONGODB_URI: "mongodb://127.0.0.1:1/laptop_zone_test",
      ADMIN_EMAIL: "admin@example.com",
      ADMIN_PASSWORD: "weak",
    },
    encoding: "utf8",
  });

  const output = `${result.stdout}\n${result.stderr}`;
  assert.equal(result.status, 1);
  assert.match(output, /at least 8 characters/);
  assert.ok(!output.includes("ADMIN_PASSWORD=weak"));
  assert.ok(!output.includes("passwordHash"));
});

test("createAdmin script creates an admin through the provisioning flow", async () => {
  const originalConnectDB = db.connectDB;
  const originalDisconnectDB = db.disconnectDB;
  let connectCalls = 0;
  let disconnectCalls = 0;
  let storedDocument;
  let output = "";

  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args) => {
    output += `${args.join(" ")}\n`;
  };
  console.error = (...args) => {
    output += `${args.join(" ")}\n`;
  };

  try {
    await withPatched(
      db,
      "connectDB",
      async () => {
        connectCalls += 1;
      },
      async () => {
        await withPatched(
          db,
          "disconnectDB",
          async () => {
            disconnectCalls += 1;
          },
          async () => {
            await withPatched(Admin, "findOne", mockQueryResult(null), async () => {
              await withPatched(
                Admin,
                "create",
                async (document) => {
                  storedDocument = document;
                  return {
                    _id: new mongoose.Types.ObjectId(),
                    ...document,
                    name: "Administrator",
                  };
                },
                async () => {
                  delete require.cache[
                    require.resolve("../scripts/createAdmin.js")
                  ];
                  const { runCreateAdmin } = require("../scripts/createAdmin.js");
                  const exitCode = await runCreateAdmin();
                  assert.equal(exitCode, 0);
                },
              );
            });
          },
        );
      },
    );
  } finally {
    console.log = originalLog;
    console.error = originalError;
    db.connectDB = originalConnectDB;
    db.disconnectDB = originalDisconnectDB;
  }

  assert.equal(connectCalls, 1);
  assert.equal(disconnectCalls, 1);
  assert.equal(storedDocument.email, "admin@example.com");
  assert.match(storedDocument.passwordHash, /^\$2[aby]\$\d{2}\$/);
  assert.equal(
    await bcrypt.compare("StrongPass123", storedDocument.passwordHash),
    true,
  );
  assert.ok(!output.includes("StrongPass123"));
  assert.ok(!output.includes(storedDocument.passwordHash));
  assert.match(output, /Admin account created for admin@example.com/);
});

test("database error formatting redacts credentials and password hashes", () => {
  const fakeHash =
    "$2b$12$iho1JOMqEwZdDjDK.v4R8OMQavfSU7nXO5vDxAerXfl67soAAdbOO";
  const message = db.formatDbError(
    new Error(
      `Connection failed for mongodb://demoUser:SuperSecretPass@db.example.com/lz?password=AnotherSecret ${fakeHash}`,
    ),
  );

  assert.ok(!message.includes("demoUser"));
  assert.ok(!message.includes("SuperSecretPass"));
  assert.ok(!message.includes("AnotherSecret"));
  assert.ok(!message.includes(fakeHash));
  assert.match(message, /mongodb:\/\/\*\*\*:\*\*\*@/);
});

test("MongoDB connection failures reject with a sanitized error", async () => {
  await assert.rejects(
    () =>
      db.connectDB(
        "mongodb://demoUser:SuperSecretPass@127.0.0.1:1/laptop_zone_test",
        {
          serverSelectionTimeoutMS: 250,
          connectTimeoutMS: 250,
        },
      ),
    (error) => {
      assert.match(error.message, /MongoDB connection failed/);
      assert.ok(!error.message.includes("SuperSecretPass"));
      assert.ok(!error.message.includes("demoUser"));
      return true;
    },
  );

  await db.disconnectDB();
});
