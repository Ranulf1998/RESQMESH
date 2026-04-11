// server.js - ResQMesh Backend with Updated Database Structure
require("dotenv").config();
const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const WebSocket = require("ws");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;
const APP_TIMEZONE = process.env.TZ || "UTC";

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

pool.on("connect", async (client) => {
  try {
    await client.query("SELECT set_config('TIMEZONE', $1, false)", [
      APP_TIMEZONE,
    ]);
  } catch (error) {
    console.error(
      `⚠️ Failed to set DB timezone to ${APP_TIMEZONE}:`,
      error.message,
    );
  }
});

// Test connection
pool.connect((err, client, release) => {
  if (err) {
    console.error("❌ Database error:", err.message);
  } else {
    console.log("✅ Connected to Neon PostgreSQL");
    console.log(`🕒 Timezone: ${APP_TIMEZONE}`);
    release();
  }
});

app.use(cors());
app.use(express.json());

const JWT_SECRET =
  process.env.JWT_SECRET_KEY || process.env.JWT_SECRET || "resqmesh-secret";

// ============= ENCRYPTION SETUP =============
const ENCRYPTION_KEY_BASE64 = process.env.ENCRYPTION_KEY;
const IV_LENGTH = 16;

let ENCRYPTION_KEY;
if (ENCRYPTION_KEY_BASE64) {
  ENCRYPTION_KEY = Buffer.from(ENCRYPTION_KEY_BASE64, "base64");
  console.log("🔐 Encryption initialized with AES-256-CBC");
} else {
  console.warn("⚠️ ENCRYPTION_KEY not found in .env");
}

function encrypt(text) {
  if (!text) return null;
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-cbc", ENCRYPTION_KEY, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    return iv.toString("hex") + ":" + encrypted;
  } catch (error) {
    console.error("Encryption error:", error);
    return text;
  }
}

function decrypt(text) {
  if (!text) return null;

  if (!text.includes(":")) {
    return text;
  }

  try {
    const textParts = text.split(":");
    const iv = Buffer.from(textParts.shift(), "hex");
    const encryptedText = textParts.join(":");
    const decipher = crypto.createDecipheriv("aes-256-cbc", ENCRYPTION_KEY, iv);
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (error) {
    console.error("Decryption error:", error);
    return text;
  }
}

// ============= AUTHENTICATION =============
app.post("/api/auth/setup/create-admin", async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log("📝 Creating admin:", username);

    const hashed = await bcrypt.hash(password, 10);

    const code = `ADMIN_${Date.now()}`;
    const phoneHash = `admin_hash_${Date.now()}`;
    const phoneEncrypted = `admin_phone_${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO users (
                code, phone_hash, phone_encrypted, first_name, last_name, password_hash, role, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, 'admin', NOW(), NOW()) 
            RETURNING id, code, first_name as username, last_name, role`,
      [code, phoneHash, phoneEncrypted, username, "Administrator", hashed],
    );

    console.log(`✅ Admin created: ${username} (ID: ${result.rows[0].id})`);
    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    console.error("❌ Create admin error:", error.message);
    res.status(500).json({ error: "Failed to create admin: " + error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await pool.query(
      `SELECT id, first_name as username, password_hash, role 
             FROM users 
             WHERE (first_name = $1 OR code = $1) AND deleted = false`,
      [username],
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" },
    );

    console.log(`✅ User logged in: ${user.username}`);
    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
});

app.get("/api/auth/verify", (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ valid: false });
  try {
    jwt.verify(token, JWT_SECRET);
    res.json({ valid: true });
  } catch {
    res.status(401).json({ valid: false });
  }
});

app.put("/api/auth/update-profile", async (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Not authenticated" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;
    const { username, currentPassword, newPassword } = req.body;

    const userResult = await pool.query(
      "SELECT id, first_name as username, password_hash, role FROM users WHERE id = $1 AND deleted = false",
      [userId],
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    if (newPassword) {
      const isValid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!isValid) {
        return res.status(401).json({ error: "Current password is incorrect" });
      }
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await pool.query(
        `UPDATE users SET first_name = $1, password_hash = $2, updated_at = NOW() WHERE id = $3`,
        [username, hashedPassword, userId],
      );
    } else {
      await pool.query(
        `UPDATE users SET first_name = $1, updated_at = NOW() WHERE id = $2`,
        [username, userId],
      );
    }

    const newToken = jwt.sign(
      { id: user.id, username: username, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" },
    );

    res.json({
      success: true,
      message: "Profile updated successfully",
      token: newToken,
      user: { id: user.id, username: username, role: user.role },
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// ============= RESCUE TEAMS =============
app.get("/api/teams", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT 
                rt.id, 
                rt.name, 
                rt.status, 
                rt.created_at, 
                rt.updated_at,
                (
                    SELECT rl.latitude
                    FROM rescuer_locations rl
                    JOIN users u ON rl.rescuer_id = u.id
                    WHERE u.team_id = rt.id AND u.role = 'rescuer' AND u.deleted = false
                    ORDER BY rl.recorded_at DESC
                    LIMIT 1
                ) as lat,
                (
                    SELECT rl.longitude
                    FROM rescuer_locations rl
                    JOIN users u ON rl.rescuer_id = u.id
                    WHERE u.team_id = rt.id AND u.role = 'rescuer' AND u.deleted = false
                    ORDER BY rl.recorded_at DESC
                    LIMIT 1
                ) as lng,
                (
                    SELECT (rl.recorded_at AT TIME ZONE 'UTC')::timestamp
                    FROM rescuer_locations rl
                    JOIN users u ON rl.rescuer_id = u.id
                    WHERE u.team_id = rt.id AND u.role = 'rescuer' AND u.deleted = false
                    ORDER BY rl.recorded_at DESC
                    LIMIT 1
                ) as last_location_update,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', u.id,
                            'code', u.code,
                            'first_name', u.first_name,
                            'middle_name', u.middle_name,
                            'last_name', u.last_name,
                            'age', u.age,
                            'occupation', u.occupation,
                            'blood_type', u.blood_type,
                            'address_encrypted', u.address_encrypted,
                            'phone_encrypted', u.phone_encrypted,
                            'role', u.role,
                            'status', 'available',
                            'email', NULL
                        ) ORDER BY u.id
                    ) FILTER (WHERE u.id IS NOT NULL AND u.role = 'rescuer'), 
                    '[]'::json
                ) as members
            FROM rescue_teams rt
            LEFT JOIN users u ON rt.id = u.team_id AND u.role = 'rescuer' AND u.deleted = false
            WHERE rt.deleted = false
            GROUP BY rt.id
            ORDER BY rt.created_at DESC
        `);

    const decryptedTeams = result.rows.map((team) => ({
      ...team,
      lat: team.lat ? parseFloat(team.lat) : null,
      lng: team.lng ? parseFloat(team.lng) : null,
      members: team.members.map((member) => ({
        ...member,
        phone_encrypted: member.phone_encrypted
          ? decrypt(member.phone_encrypted)
          : null,
        address_encrypted: member.address_encrypted
          ? decrypt(member.address_encrypted)
          : null,
      })),
    }));

    res.json(decryptedTeams);
  } catch (error) {
    console.error("Error fetching teams:", error.message);
    res.json([]);
  }
});

app.post("/api/teams", async (req, res) => {
  const { name, status } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO rescue_teams (name, status, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING *`,
      [name, status || "available"],
    );
    broadcast({ type: "TEAM_CREATED", team: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error creating team:", error);
    res.status(500).json({ error: "Failed to create team" });
  }
});

app.put("/api/teams/:id", async (req, res) => {
  const { id } = req.params;
  const { name, status } = req.body;

  try {
    const result = await pool.query(
      `UPDATE rescue_teams SET name = $1, status = $2, updated_at = NOW() WHERE id = $3 AND deleted = false RETURNING *`,
      [name, status, id],
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "Team not found" });
    broadcast({ type: "TEAM_UPDATED", team: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating team:", error);
    res.status(500).json({ error: "Failed to update team" });
  }
});

app.delete("/api/teams/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const activeAssignment = await pool.query(
      `SELECT id
             FROM assignments
             WHERE team_id = $1
               AND deleted = false
               AND status IN ('assigned', 'in-progress')
             ORDER BY assigned_at DESC
             LIMIT 1`,
      [id],
    );

    if (activeAssignment.rows.length > 0) {
      return res
        .status(409)
        .json({ error: "Cannot delete team with active assignment" });
    }

    const result = await pool.query(
      `UPDATE rescue_teams SET deleted = true, updated_at = NOW() WHERE id = $1 AND deleted = false RETURNING id`,
      [id],
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "Team not found" });

    // Also soft delete all rescuers in this team
    await pool.query(
      `UPDATE users SET deleted = true, updated_at = NOW() WHERE team_id = $1 AND role = 'rescuer'`,
      [id],
    );

    broadcast({ type: "TEAM_DELETED", teamId: parseInt(id) });
    res.json({ success: true, message: "Team deleted successfully" });
  } catch (error) {
    console.error("Error deleting team:", error);
    res.status(500).json({ error: "Failed to delete team" });
  }
});

app.patch("/api/teams/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const result = await pool.query(
      `UPDATE rescue_teams SET status = $1, updated_at = NOW() WHERE id = $2 AND deleted = false RETURNING *`,
      [status, id],
    );
    broadcast({ type: "TEAM_STATUS", team: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating team status:", error);
    res.status(500).json({ error: "Failed to update team status" });
  }
});

app.patch("/api/teams/:id/location", async (req, res) => {
  const { id } = req.params;
  const { lat, lng } = req.body;

  try {
    const result = await pool.query(
      `UPDATE rescue_teams 
             SET current_latitude = $1, current_longitude = $2, last_location_update = NOW(), updated_at = NOW() 
             WHERE id = $3 AND deleted = false 
             RETURNING *`,
      [lat, lng, id],
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "Team not found" });

    broadcast({ type: "TEAM_LOCATION_UPDATE", team: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating team location:", error);
    res.status(500).json({ error: "Failed to update team location" });
  }
});

app.get("/api/teams/:id/live-location", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `
            SELECT 
                rl.latitude, 
                rl.longitude, 
                (rl.recorded_at AT TIME ZONE 'UTC')::timestamp as recorded_at,
                CONCAT(u.first_name, ' ', u.last_name) as rescuer_name,
              u.id as rescuer_id,
              (
                SELECT COUNT(*)
                FROM users tm
                WHERE tm.team_id = $1
                  AND tm.role = 'rescuer'
                  AND tm.deleted = false
              ) as member_count
            FROM rescuer_locations rl
            JOIN users u ON rl.rescuer_id = u.id
            WHERE u.team_id = $1 AND u.role = 'rescuer' AND u.deleted = false
            ORDER BY rl.recorded_at DESC
            LIMIT 1
        `,
      [id],
    );

    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("Error fetching team live location:", error);
    res.status(500).json({ error: "Failed to fetch team location" });
  }
});

// ============= RESCUERS =============
app.post("/api/teams/:id/members", async (req, res) => {
  const { id } = req.params;
  const {
    firstName,
    lastName,
    middleName,
    age,
    occupation,
    blood_type,
    address,
    phone,
    password,
  } = req.body;

  if (!firstName || !lastName)
    return res.status(400).json({ error: "First and last name are required" });
  if (!phone)
    return res.status(400).json({ error: "Phone number is required" });
  if (!password) return res.status(400).json({ error: "Password is required" });

  try {
    const teamCheck = await pool.query(
      "SELECT id FROM rescue_teams WHERE id = $1 AND deleted = false",
      [id],
    );
    if (teamCheck.rows.length === 0)
      return res.status(404).json({ error: "Team not found" });

    let code = "";
    let isUnique = false;
    let counter = 1;

    const maxCodeResult = await pool.query(
      `SELECT code FROM users WHERE code LIKE 'RS%' ORDER BY code DESC LIMIT 1`,
    );

    if (maxCodeResult.rows.length > 0) {
      const lastCode = maxCodeResult.rows[0].code;
      const lastNumber = parseInt(lastCode.substring(2));
      if (!isNaN(lastNumber)) {
        counter = lastNumber + 1;
      }
    }

    while (!isUnique) {
      const paddedNumber = counter.toString().padStart(4, "0");
      code = `RS${paddedNumber}`;

      const existing = await pool.query(
        "SELECT id FROM users WHERE code = $1",
        [code],
      );
      if (existing.rows.length === 0) {
        isUnique = true;
      } else {
        counter++;
      }
    }

    const phoneHash = await bcrypt.hash(phone, 10);
    const phoneEncrypted = encrypt(phone);
    const addressEncrypted = address ? encrypt(address) : null;
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (
                code, 
                phone_hash, 
                phone_encrypted, 
                first_name, 
                middle_name, 
                last_name, 
                age, 
                occupation, 
                blood_type, 
                address_encrypted, 
                role, 
                team_id, 
                password_hash, 
                created_at, 
                updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'rescuer', $11, $12, NOW(), NOW())
            RETURNING id, code, first_name, middle_name, last_name, age, occupation, blood_type, address_encrypted as address, phone_encrypted as phone, role, team_id`,
      [
        code,
        phoneHash,
        phoneEncrypted,
        firstName,
        middleName || null,
        lastName,
        age || null,
        occupation || null,
        blood_type || null,
        addressEncrypted,
        id,
        hashedPassword,
      ],
    );

    const newRescuer = result.rows[0];
    broadcast({ type: "TEAM_MEMBER_ADDED", member: newRescuer });
    res.json(newRescuer);
  } catch (error) {
    console.error("Error adding rescuer:", error);
    res.status(500).json({ error: "Failed to add rescuer: " + error.message });
  }
});

app.get("/api/team-members", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT 
                u.id, 
                u.code,
                u.first_name, 
                u.middle_name, 
                u.last_name, 
                u.age, 
                u.occupation, 
                u.blood_type, 
                u.address_encrypted as address,
                u.phone_encrypted as phone, 
                u.role, 
                u.team_id, 
                rt.name as team_name, 
                u.created_at, 
                (u.last_seen AT TIME ZONE 'UTC')::timestamp as last_seen, 
                u.updated_at,
                rl.latitude,
                rl.longitude,
                (rl.recorded_at AT TIME ZONE 'UTC')::timestamp as last_location_update,
                CASE 
                    WHEN EXISTS (
                        SELECT 1 FROM assignments a 
                        WHERE a.rescuer_id = u.id 
                        AND a.status IN ('assigned', 'in-progress')
                        AND a.deleted = false
                    ) THEN 'deployed'
                    ELSE 'available'
                END as status
            FROM users u
            LEFT JOIN rescue_teams rt ON u.team_id = rt.id
            LEFT JOIN (
                SELECT DISTINCT ON (rescuer_id) 
                    rescuer_id, 
                    latitude, 
                    longitude, 
                    recorded_at
                FROM rescuer_locations
                ORDER BY rescuer_id, recorded_at DESC
            ) rl ON u.id = rl.rescuer_id
            WHERE u.role = 'rescuer' AND u.deleted = false
            ORDER BY u.created_at DESC
        `);

    const decryptedMembers = result.rows.map((member) => ({
      ...member,
      phone: member.phone ? decrypt(member.phone) : null,
      address: member.address ? decrypt(member.address) : null,
      latitude: member.latitude ? parseFloat(member.latitude) : null,
      longitude: member.longitude ? parseFloat(member.longitude) : null,
    }));

    res.json(decryptedMembers);
  } catch (error) {
    console.error("Error fetching rescuers:", error.message);
    res.json([]);
  }
});

app.put("/api/team-members/:id", async (req, res) => {
  const { id } = req.params;
  const {
    firstName,
    lastName,
    middleName,
    age,
    occupation,
    blood_type,
    address,
    phone,
    password,
    team_id,
  } = req.body;

  try {
    const checkResult = await pool.query(
      "SELECT id FROM users WHERE id = $1 AND role = $2 AND deleted = false",
      [id, "rescuer"],
    );
    if (checkResult.rows.length === 0)
      return res.status(404).json({ error: "Rescuer not found" });

    let phoneHash = null;
    let phoneEncrypted = null;
    if (phone) {
      phoneHash = await bcrypt.hash(phone, 10);
      phoneEncrypted = encrypt(phone);
    }

    let addressEncrypted = address ? encrypt(address) : null;

    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (firstName) {
      updates.push(`first_name = $${paramIndex++}`);
      values.push(firstName);
    }
    if (middleName !== undefined) {
      updates.push(`middle_name = $${paramIndex++}`);
      values.push(middleName);
    }
    if (lastName) {
      updates.push(`last_name = $${paramIndex++}`);
      values.push(lastName);
    }
    if (age !== undefined) {
      updates.push(`age = $${paramIndex++}`);
      values.push(age);
    }
    if (occupation !== undefined) {
      updates.push(`occupation = $${paramIndex++}`);
      values.push(occupation);
    }
    if (blood_type !== undefined) {
      updates.push(`blood_type = $${paramIndex++}`);
      values.push(blood_type);
    }
    if (addressEncrypted !== undefined) {
      updates.push(`address_encrypted = $${paramIndex++}`);
      values.push(addressEncrypted);
    }
    if (phoneEncrypted) {
      updates.push(`phone_encrypted = $${paramIndex++}`);
      values.push(phoneEncrypted);
    }
    if (phoneHash) {
      updates.push(`phone_hash = $${paramIndex++}`);
      values.push(phoneHash);
    }
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push(`password_hash = $${paramIndex++}`);
      values.push(hashedPassword);
    }
    if (team_id !== undefined) {
      updates.push(`team_id = $${paramIndex++}`);
      values.push(team_id);
    }

    updates.push(`updated_at = NOW()`);

    const query = `UPDATE users SET ${updates.join(", ")} WHERE id = $${paramIndex} AND role = 'rescuer' RETURNING id, code, first_name, middle_name, last_name, age, occupation, blood_type, address_encrypted as address, phone_encrypted as phone, role, team_id`;
    values.push(id);

    const result = await pool.query(query, values);

    const updated = result.rows[0];
    broadcast({ type: "TEAM_MEMBER_UPDATED", member: updated });
    res.json(updated);
  } catch (error) {
    console.error("Error updating rescuer:", error);
    res.status(500).json({ error: "Failed to update rescuer" });
  }
});

app.delete("/api/team-members/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const activeAssignment = await pool.query(
      `SELECT id
             FROM assignments
             WHERE rescuer_id = $1
               AND deleted = false
               AND status IN ('assigned', 'in-progress')
             ORDER BY assigned_at DESC
             LIMIT 1`,
      [id],
    );

    if (activeAssignment.rows.length > 0) {
      return res
        .status(409)
        .json({ error: "Cannot delete rescuer with active assignment" });
    }

    const result = await pool.query(
      "UPDATE users SET deleted = true, updated_at = NOW() WHERE id = $1 AND role = $2 RETURNING id",
      [id, "rescuer"],
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "Rescuer not found" });
    broadcast({ type: "TEAM_MEMBER_DELETED", member: { id: parseInt(id) } });
    res.json({ success: true, deleted: { id: parseInt(id) } });
  } catch (error) {
    console.error("Error deleting rescuer:", error);
    res.status(500).json({ error: "Failed to delete rescuer" });
  }
});

// ============= RESCUER LOCATIONS =============
app.post("/api/rescuer-locations", async (req, res) => {
  const { rescuer_id, latitude, longitude, node_id } = req.body;

  if (!rescuer_id || !latitude || !longitude) {
    return res
      .status(400)
      .json({ error: "rescuer_id, latitude, and longitude are required" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO rescuer_locations (rescuer_id, latitude, longitude, node_id, recorded_at)
             VALUES ($1, $2, $3, $4, NOW())
             RETURNING *`,
      [rescuer_id, latitude, longitude, node_id || null],
    );

    await pool.query(
      `UPDATE users SET last_seen = NOW(), updated_at = NOW() WHERE id = $1`,
      [rescuer_id],
    );

    broadcast({
      type: "RESCUER_LOCATION_UPDATE",
      location: result.rows[0],
      rescuer_id: rescuer_id,
    });

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error saving rescuer location:", error);
    res.status(500).json({ error: "Failed to save location" });
  }
});

app.get("/api/rescuer-locations/:rescuer_id/latest", async (req, res) => {
  const { rescuer_id } = req.params;

  try {
    const result = await pool.query(
      `SELECT id, rescuer_id, latitude, longitude, (recorded_at AT TIME ZONE 'UTC')::timestamp as recorded_at
             FROM rescuer_locations
             WHERE rescuer_id = $1
             ORDER BY recorded_at DESC
             LIMIT 1`,
      [rescuer_id],
    );

    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("Error fetching latest location:", error);
    res.status(500).json({ error: "Failed to fetch location" });
  }
});

app.get("/api/rescuer-locations/:rescuer_id/history", async (req, res) => {
  const { rescuer_id } = req.params;
  const { limit = 100 } = req.query;

  try {
    const result = await pool.query(
      `SELECT id, rescuer_id, latitude, longitude, (recorded_at AT TIME ZONE 'UTC')::timestamp as recorded_at
             FROM rescuer_locations
             WHERE rescuer_id = $1
             ORDER BY recorded_at DESC
             LIMIT $2`,
      [rescuer_id, limit],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching location history:", error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

// ============= RESCUER SESSIONS =============
app.post("/api/rescuer-sessions", async (req, res) => {
  const { rescuer_id, node_id, jwt_jti } = req.body;

  if (!rescuer_id || !node_id) {
    return res
      .status(400)
      .json({ error: "rescuer_id and node_id are required" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO rescuer_sessions (rescuer_id, node_id, jwt_jti, logged_in_at, last_seen_at)
             VALUES ($1, $2, $3, NOW(), NOW())
             ON CONFLICT (rescuer_id) 
             DO UPDATE SET node_id = $2, jwt_jti = $3, last_seen_at = NOW()
             RETURNING *`,
      [rescuer_id, node_id, jwt_jti || null],
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error creating session:", error);
    res.status(500).json({ error: "Failed to create session" });
  }
});

app.get("/api/rescuer-sessions/:rescuer_id", async (req, res) => {
  const { rescuer_id } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM rescuer_sessions WHERE rescuer_id = $1`,
      [rescuer_id],
    );

    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("Error fetching session:", error);
    res.status(500).json({ error: "Failed to fetch session" });
  }
});

app.delete("/api/rescuer-sessions/:rescuer_id", async (req, res) => {
  const { rescuer_id } = req.params;

  try {
    await pool.query(`DELETE FROM rescuer_sessions WHERE rescuer_id = $1`, [
      rescuer_id,
    ]);
    res.json({ success: true, message: "Session ended" });
  } catch (error) {
    console.error("Error deleting session:", error);
    res.status(500).json({ error: "Failed to end session" });
  }
});

// ============= DISTRESS SIGNALS =============
app.get("/api/distress-signals", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT ds.id, ds.code, ds.origin_node_id, ds.user_code, ds.first_name, ds.last_name, ds.phone, ds.blood_type, ds.age, ds.reason, ds.latitude, ds.longitude,
                   (ds.timestamp AT TIME ZONE 'UTC')::timestamp as created_at,
                   ds.status, ds.priority, ds.ack_received,
                   (ds.updated_at AT TIME ZONE 'UTC')::timestamp as updated_at
            FROM distress_signals ds
            WHERE ds.deleted = false
            ORDER BY ds.timestamp DESC
        `);
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching distress signals:", error.message);
    res.json([]);
  }
});

app.get("/api/distress-signals/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT ds.id, ds.code, ds.origin_node_id, ds.user_code, ds.first_name, ds.last_name, ds.phone, ds.blood_type, ds.age, ds.reason, ds.latitude, ds.longitude,
                    (ds.timestamp AT TIME ZONE 'UTC')::timestamp as created_at,
                    ds.status, ds.priority, ds.ack_received,
                    (ds.updated_at AT TIME ZONE 'UTC')::timestamp as updated_at
             FROM distress_signals ds
             WHERE ds.id = $1 AND ds.deleted = false`,
      [id],
    );
    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("Error fetching distress signal:", error);
    res.status(500).json({ error: "Failed to fetch distress signal" });
  }
});

app.patch("/api/distress-signals/:id", async (req, res) => {
  const { id } = req.params;
  const { status, ack_received, priority } = req.body;
  try {
    const updates = [],
      values = [];
    let paramIndex = 1;
    if (status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      values.push(status);
    }
    if (ack_received !== undefined) {
      updates.push(`ack_received = $${paramIndex++}`);
      values.push(ack_received);
    }
    if (priority !== undefined) {
      updates.push(`priority = $${paramIndex++}`);
      values.push(priority);
    }
    updates.push(`updated_at = NOW()`);
    if (updates.length === 1)
      return res.status(400).json({ error: "No fields to update" });

    const query = `UPDATE distress_signals SET ${updates.join(", ")} WHERE id = $${paramIndex} AND deleted = false RETURNING *`;
    values.push(id);
    const result = await pool.query(query, values);
    broadcast({ type: "DISTRESS_SIGNAL_UPDATE", signal: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating distress signal:", error);
    res.status(500).json({ error: "Failed to update distress signal" });
  }
});

app.delete("/api/distress-signals/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE distress_signals SET deleted = true, updated_at = NOW() WHERE id = $1 AND deleted = false RETURNING id`,
      [id],
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "Distress signal not found" });

    broadcast({ type: "DISTRESS_SIGNAL_DELETED", signalId: parseInt(id) });
    res.json({ success: true, message: "Emergency deleted successfully" });
  } catch (error) {
    console.error("Error deleting distress signal:", error);
    res.status(500).json({ error: "Failed to delete emergency" });
  }
});

app.post("/api/distress-signals", async (req, res) => {
  const {
    origin_node_id,
    name,
    phone,
    reason,
    latitude,
    longitude,
    priority,
    first_name,
    last_name,
    blood_type,
    age,
    user_code,
  } = req.body;
  try {
    const code = `DS_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const result = await pool.query(
      `INSERT INTO distress_signals (code, origin_node_id, user_code, first_name, last_name, phone, reason, latitude, longitude, priority, blood_type, age, status, timestamp, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending', NOW(), NOW(), NOW()) RETURNING *`,
      [
        code,
        origin_node_id,
        user_code,
        first_name,
        last_name,
        phone,
        reason,
        latitude,
        longitude,
        priority || "medium",
        blood_type,
        age,
      ],
    );
    broadcast({ type: "NEW_DISTRESS_SIGNAL", signal: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error creating distress signal:", error);
    res.status(500).json({ error: "Failed to create distress signal" });
  }
});

// ============= ASSIGNMENTS =============
app.get("/api/assignments", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT 
                a.id, a.distress_id, a.team_id, a.rescuer_id, a.assigned_by, a.assigned_at, a.eta_minutes as eta, a.status,
                a.origin_node_id, a.target_node_id, a.route_data, a.eta_updated_at, a.updated_at,
                ds.reason as emergency_type, 
                ds.latitude as emergency_lat, 
                ds.longitude as emergency_lng, 
                ds.status as emergency_status,
                ds.code as signal_code,
                NULLIF(TRIM(CONCAT(COALESCE(ds.first_name, ''), ' ', COALESCE(ds.last_name, ''))), '') as distress_reporter_name,
                rt.name as team_name,
                (
                    SELECT COUNT(*)
                    FROM users tm
                    WHERE tm.team_id = a.team_id
                      AND tm.role = 'rescuer'
                      AND tm.deleted = false
                ) as team_member_count,
                CONCAT(u.first_name, ' ', u.last_name) as rescuer_name,
                rl.latitude as rescuer_lat,
                rl.longitude as rescuer_lng,
                rl.recorded_at as rescuer_last_update,
                CASE 
                    WHEN assigner.role = 'admin' THEN 'Administrator'
                    ELSE CONCAT(assigner.first_name, ' ', assigner.last_name)
                END as assigned_by_name
            FROM assignments a
            LEFT JOIN distress_signals ds ON a.distress_id = ds.id AND ds.deleted = false
            LEFT JOIN rescue_teams rt ON a.team_id = rt.id AND rt.deleted = false
            LEFT JOIN users u ON a.rescuer_id = u.id AND u.deleted = false
            LEFT JOIN users assigner ON a.assigned_by = assigner.id
            LEFT JOIN (
                SELECT DISTINCT ON (rescuer_id) 
                    rescuer_id, 
                    latitude, 
                    longitude, 
                    (recorded_at AT TIME ZONE 'UTC')::timestamp as recorded_at
                FROM rescuer_locations
                ORDER BY rescuer_id, recorded_at DESC
            ) rl ON a.rescuer_id = rl.rescuer_id
            WHERE a.deleted = false
            ORDER BY a.assigned_at DESC
        `);
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching assignments:", error.message);
    res.json([]);
  }
});

const ACTIVE_ASSIGNMENT_STATUSES = ["assigned", "in-progress"];

function normalizeAssignmentStatus(status) {
  if (status === undefined || status === null) return null;
  const normalized = String(status).trim().toLowerCase();
  if (normalized === "in_progress") return "in-progress";
  if (normalized === "cancelled") return "canceled";
  return normalized;
}

function isActiveAssignmentStatus(status) {
  return ACTIVE_ASSIGNMENT_STATUSES.includes(normalizeAssignmentStatus(status));
}

app.post("/api/assignments", async (req, res) => {
  const {
    emergency_id,
    team_id,
    rescuer_id,
    eta,
    origin_node_id,
    target_node_id,
  } = req.body;
  const client = await pool.connect();

  const token = req.headers.authorization?.split(" ")[1];
  let assignedBy = null;
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      assignedBy = decoded.id;
    } catch (e) {}
  }
  if (!assignedBy) {
    const adminResult = await pool.query(
      "SELECT id FROM users WHERE role = 'admin' LIMIT 1",
    );
    if (adminResult.rows.length > 0) assignedBy = adminResult.rows[0].id;
  }

  try {
    await client.query("BEGIN");
    const distressCheck = await client.query(
      "SELECT id, origin_node_id, status FROM distress_signals WHERE id = $1 AND deleted = false",
      [emergency_id],
    );
    if (distressCheck.rows.length === 0)
      throw new Error("Distress signal not found");
    if (["resolved", "canceled"].includes(distressCheck.rows[0].status)) {
      const error = new Error(
        "Cannot assign team to a resolved or canceled emergency",
      );
      error.statusCode = 409;
      throw error;
    }

    const activeDistressAssignment = await client.query(
      `SELECT a.id
             FROM assignments a
             WHERE a.distress_id = $1
               AND a.deleted = false
               AND a.status IN ('assigned', 'in-progress')
             ORDER BY a.assigned_at DESC
             LIMIT 1`,
      [emergency_id],
    );

    if (activeDistressAssignment.rows.length > 0) {
      const error = new Error(
        "This emergency already has an active assignment",
      );
      error.statusCode = 409;
      throw error;
    }

    const teamCheck = await client.query(
      "SELECT id FROM rescue_teams WHERE id = $1 AND deleted = false",
      [team_id],
    );
    if (teamCheck.rows.length === 0) throw new Error("Team not found");

    const resolvedOriginNodeId = origin_node_id || "MN00003";
    const resolvedTargetNodeId =
      target_node_id || distressCheck.rows[0].origin_node_id || null;

    const activeTeamAssignment = await client.query(
      `SELECT a.id
             FROM assignments a
             WHERE a.team_id = $1
               AND a.deleted = false
               AND a.status IN ('assigned', 'in-progress')
             ORDER BY a.assigned_at DESC
             LIMIT 1`,
      [team_id],
    );

    if (activeTeamAssignment.rows.length > 0) {
      const error = new Error(
        "This team is already assigned to another distress signal",
      );
      error.statusCode = 409;
      throw error;
    }

    let resolvedRescuerId = rescuer_id || null;

    if (resolvedRescuerId) {
      const rescuerCheck = await client.query(
        `SELECT u.id
                 FROM users u
                 WHERE u.id = $1
                   AND u.team_id = $2
                   AND u.role = 'rescuer'
                   AND u.deleted = false
                 LIMIT 1`,
        [resolvedRescuerId, team_id],
      );

      if (rescuerCheck.rows.length === 0) {
        const error = new Error("Selected rescuer is not valid for this team");
        error.statusCode = 400;
        throw error;
      }

      const rescuerBusy = await client.query(
        `SELECT a.id
                 FROM assignments a
                 WHERE a.rescuer_id = $1
                   AND a.deleted = false
                   AND a.status IN ('assigned', 'in-progress')
                 ORDER BY a.assigned_at DESC
                 LIMIT 1`,
        [resolvedRescuerId],
      );

      if (rescuerBusy.rows.length > 0) {
        const error = new Error(
          "Selected rescuer already has an active assignment",
        );
        error.statusCode = 409;
        throw error;
      }
    } else {
      const availableRescuer = await client.query(
        `SELECT u.id
                 FROM users u
                 WHERE u.team_id = $1
                   AND u.role = 'rescuer'
                   AND u.deleted = false
                   AND NOT EXISTS (
                       SELECT 1
                       FROM assignments a
                       WHERE a.rescuer_id = u.id
                         AND a.deleted = false
                         AND a.status IN ('assigned', 'in-progress')
                   )
                 ORDER BY u.id ASC
                 LIMIT 1`,
        [team_id],
      );

      if (availableRescuer.rows.length === 0) {
        const error = new Error("No available rescuer found in selected team");
        error.statusCode = 409;
        throw error;
      }

      resolvedRescuerId = availableRescuer.rows[0].id;
    }

    const result = await client.query(
      `INSERT INTO assignments (distress_id, team_id, rescuer_id, assigned_by, eta_minutes, status, assigned_at, origin_node_id, target_node_id, updated_at)
             VALUES ($1, $2, $3, $4, $5, 'assigned', NOW(), $6, $7, NOW()) RETURNING *`,
      [
        emergency_id,
        team_id,
        resolvedRescuerId,
        assignedBy,
        eta ? parseInt(eta) : null,
        resolvedOriginNodeId,
        resolvedTargetNodeId,
      ],
    );

    await client.query(
      `UPDATE distress_signals SET status = 'active', updated_at = NOW() WHERE id = $1`,
      [emergency_id],
    );
    await client.query(
      `UPDATE rescue_teams SET status = 'deployed', updated_at = NOW() WHERE id = $1`,
      [team_id],
    );
    await client.query("COMMIT");

    broadcast({ type: "ASSIGNMENT_CREATED", assignment: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating assignment:", error);
    res
      .status(error.statusCode || 500)
      .json({ error: error.message || "Failed to create assignment" });
  } finally {
    client.release();
  }
});

app.put("/api/assignments/:id", async (req, res) => {
  const { id } = req.params;
  const { status, eta, route_data } = req.body;
  const normalizedStatus = normalizeAssignmentStatus(status);

  if (
    status !== undefined &&
    !["assigned", "in-progress", "completed", "canceled"].includes(
      normalizedStatus,
    )
  ) {
    return res.status(400).json({ error: "Invalid assignment status" });
  }

  if (status === undefined && eta === undefined && route_data === undefined) {
    return res.status(400).json({ error: "No fields to update" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const current = await client.query(
      `SELECT id, distress_id, team_id, rescuer_id, status, eta_minutes, route_data
             FROM assignments
             WHERE id = $1 AND deleted = false
             FOR UPDATE`,
      [id],
    );

    if (current.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Assignment not found" });
    }

    const existing = current.rows[0];
    const nextStatus = normalizedStatus || existing.status;
    const nextEta =
      eta === undefined
        ? existing.eta_minutes
        : eta === null || eta === ""
          ? null
          : parseInt(eta);

    if (
      eta !== undefined &&
      eta !== null &&
      eta !== "" &&
      Number.isNaN(nextEta)
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid ETA value" });
    }

    const updated = await client.query(
      `UPDATE assignments
             SET status = $1,
                 eta_minutes = $2,
                 route_data = COALESCE($3, route_data),
                 updated_at = NOW()
             WHERE id = $4 AND deleted = false
             RETURNING *`,
      [nextStatus, nextEta, route_data, id],
    );

    const assignment = updated.rows[0];

    if (nextStatus === "completed") {
      await client.query(
        `UPDATE distress_signals SET status = 'resolved', updated_at = NOW() WHERE id = $1`,
        [assignment.distress_id],
      );
      await client.query(
        `UPDATE rescue_teams SET status = 'available', updated_at = NOW() WHERE id = $1`,
        [assignment.team_id],
      );
      broadcast({ type: "MISSION_COMPLETE", assignment });
    } else if (nextStatus === "canceled") {
      await client.query(
        `UPDATE distress_signals SET status = 'canceled', updated_at = NOW() WHERE id = $1`,
        [assignment.distress_id],
      );

      const otherActiveForTeam = await client.query(
        `SELECT 1
                 FROM assignments
                 WHERE team_id = $1
                   AND id <> $2
                   AND deleted = false
                   AND status IN ('assigned', 'in-progress')
                 LIMIT 1`,
        [assignment.team_id, assignment.id],
      );

      const nextTeamStatus =
        otherActiveForTeam.rows.length > 0 ? "deployed" : "available";
      await client.query(
        `UPDATE rescue_teams SET status = $1, updated_at = NOW() WHERE id = $2`,
        [nextTeamStatus, assignment.team_id],
      );
    } else if (isActiveAssignmentStatus(nextStatus)) {
      await client.query(
        `UPDATE distress_signals SET status = 'active', updated_at = NOW() WHERE id = $1`,
        [assignment.distress_id],
      );
      await client.query(
        `UPDATE rescue_teams SET status = 'deployed', updated_at = NOW() WHERE id = $1`,
        [assignment.team_id],
      );
    }

    await client.query("COMMIT");
    broadcast({ type: "ASSIGNMENT_UPDATE", assignment });
    res.json(assignment);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating assignment:", error);
    res.status(500).json({ error: "Failed to update assignment" });
  } finally {
    client.release();
  }
});

app.delete("/api/assignments/:id", async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const current = await client.query(
      `SELECT id, distress_id, team_id, rescuer_id, status
             FROM assignments
             WHERE id = $1 AND deleted = false
             FOR UPDATE`,
      [id],
    );

    if (current.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Assignment not found" });
    }

    const assignment = current.rows[0];

    await client.query(
      `UPDATE assignments
             SET deleted = true, status = 'canceled', updated_at = NOW()
             WHERE id = $1 AND deleted = false`,
      [id],
    );

    await client.query(
      `UPDATE distress_signals SET status = 'canceled', updated_at = NOW() WHERE id = $1`,
      [assignment.distress_id],
    );

    const otherActiveForTeam = await client.query(
      `SELECT 1
             FROM assignments
             WHERE team_id = $1
               AND id <> $2
               AND deleted = false
               AND status IN ('assigned', 'in-progress')
             LIMIT 1`,
      [assignment.team_id, assignment.id],
    );

    const nextTeamStatus =
      otherActiveForTeam.rows.length > 0 ? "deployed" : "available";
    await client.query(
      `UPDATE rescue_teams SET status = $1, updated_at = NOW() WHERE id = $2`,
      [nextTeamStatus, assignment.team_id],
    );

    await client.query("COMMIT");

    const deletedAssignment = {
      ...assignment,
      status: "canceled",
      deleted: true,
    };
    broadcast({ type: "ASSIGNMENT_UPDATE", assignment: deletedAssignment });
    broadcast({ type: "ASSIGNMENT_DELETED", assignmentId: parseInt(id) });
    res.json({ success: true, message: "Assignment cancelled successfully" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error deleting assignment:", error);
    res.status(500).json({ error: "Failed to delete assignment" });
  } finally {
    client.release();
  }
});

app.get("/api/distress-signals/:id/assignment", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `
            SELECT a.*, rt.name as team_name, rt.status as team_status, CONCAT(u.first_name, ' ', u.last_name) as rescuer_name
            FROM assignments a
            LEFT JOIN rescue_teams rt ON a.team_id = rt.id AND rt.deleted = false
            LEFT JOIN users u ON a.rescuer_id = u.id AND u.deleted = false
            WHERE a.distress_id = $1 AND a.status IN ('assigned', 'in-progress') AND a.deleted = false
            ORDER BY a.assigned_at DESC LIMIT 1
        `,
      [id],
    );
    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("Error fetching assignment:", error);
    res.status(500).json({ error: "Failed to fetch assignment" });
  }
});

// ============= NODES =============
app.get("/api/nodes", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT 
                n.node_id as id, 
                n.name, 
                n.latitude as lat, 
                n.longitude as lng, 
                n.status, 
                (n.last_seen AT TIME ZONE 'UTC')::timestamp as last_seen, 
                n.users_connected, 
                n.updated_at,
        last_msg.message_timestamp as last_message_timestamp,
        last_audit.event_timestamp as last_action_timestamp,
                (
                    SELECT MAX(recorded_at) AT TIME ZONE 'UTC'
                    FROM node_metrics nm 
                    WHERE nm.node_id = n.node_id
        )::timestamp as last_metric_time
            FROM nodes n
      LEFT JOIN LATERAL (
        SELECT m.message_timestamp
        FROM mesh_node_messages m
        WHERE m.origin_node_id = n.node_id
        ORDER BY m.message_timestamp DESC
        LIMIT 1
      ) last_msg ON TRUE
      LEFT JOIN LATERAL (
        SELECT a.event_timestamp
        FROM mesh_node_audit_logs a
        WHERE a.origin_node_id = n.node_id
        ORDER BY a.event_timestamp DESC
        LIMIT 1
      ) last_audit ON TRUE
            WHERE n.deleted = false
        `);

    const processedNodes = result.rows.map((node) => {
      let mostRecentTime = node.last_seen;
      if (node.last_metric_time) {
        if (
          !mostRecentTime ||
          new Date(node.last_metric_time) > new Date(mostRecentTime)
        ) {
          mostRecentTime = node.last_metric_time;
        }
      }

      let calculatedStatus = "inactive";
      let lastSeenDisplay = "Never";

      if (mostRecentTime) {
        const now = new Date();
        const lastSeenDate = new Date(mostRecentTime);
        const diffSeconds = Math.floor((now - lastSeenDate) / 1000);
        const diffMinutes = Math.floor(diffSeconds / 60);

        if (diffSeconds < 60) {
          lastSeenDisplay = "Just now";
        } else if (diffMinutes < 60) {
          lastSeenDisplay = `${diffMinutes} min ago`;
        } else if (diffMinutes < 1440) {
          lastSeenDisplay = `${Math.floor(diffMinutes / 60)} hours ago`;
        } else {
          lastSeenDisplay = `${Math.floor(diffMinutes / 1440)} days ago`;
        }

        if (diffSeconds <= 180) {
          calculatedStatus = "active";
        }
      }

      return {
        id: node.id,
        name: node.name,
        lat: node.lat,
        lng: node.lng,
        status: calculatedStatus,
        last_seen: mostRecentTime,
        formatted_last_seen: lastSeenDisplay,
        users_connected: node.users_connected,
        last_message_timestamp: node.last_message_timestamp,
        last_action_timestamp: node.last_action_timestamp,
        updated_at: node.updated_at,
      };
    });

    res.json(processedNodes);
  } catch (error) {
    console.error("Error fetching nodes:", error.message);
    res.json([]);
  }
});

app.post("/api/nodes", async (req, res) => {
  const { id, name, lat, lng, status } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO nodes (node_id, name, latitude, longitude, status, last_seen, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW()) RETURNING *`,
      [id || name, name, lat, lng, status || "online"],
    );
    broadcast({ type: "NODE_CREATED", node: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error creating node:", error);
    res.status(500).json({ error: "Failed to create node" });
  }
});

app.patch("/api/nodes/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const result = await pool.query(
      `UPDATE nodes SET status = $1, last_seen = NOW(), updated_at = NOW() WHERE node_id = $2 AND deleted = false RETURNING *`,
      [status, id],
    );
    broadcast({ type: "NODE_STATUS", node: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating node status:", error);
    res.status(500).json({ error: "Failed to update node status" });
  }
});

app.patch("/api/nodes/:id/location", async (req, res) => {
  const { id } = req.params;
  const { lat, lng } = req.body;
  try {
    const result = await pool.query(
      `UPDATE nodes SET latitude = $1, longitude = $2, updated_at = NOW() WHERE node_id = $3 AND deleted = false RETURNING *`,
      [lat, lng, id],
    );
    broadcast({ type: "NODE_LOCATION_UPDATE", node: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating node location:", error);
    res.status(500).json({ error: "Failed to update node location" });
  }
});

app.delete("/api/nodes/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE nodes SET deleted = true, updated_at = NOW() WHERE node_id = $1 AND deleted = false RETURNING node_id`,
      [id],
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "Node not found" });

    broadcast({ type: "NODE_DELETED", nodeId: id });
    res.json({ success: true, message: "Node deleted successfully" });
  } catch (error) {
    console.error("Error deleting node:", error);
    res.status(500).json({ error: "Failed to delete node" });
  }
});

app.post("/api/nodes/:id/heartbeat", async (req, res) => {
  const { id } = req.params;
  const { battery, temperature, ram_usage, storage_usage } = req.body;
  try {
    const result = await pool.query(
      `UPDATE nodes SET last_seen = NOW(), status = 'online', updated_at = NOW() WHERE node_id = $1 AND deleted = false RETURNING *`,
      [id],
    );
    if (temperature || ram_usage || storage_usage || battery) {
      await pool.query(
        `INSERT INTO node_metrics (node_id, cpu_temp, ram_usage, storage_usage, battery_level, recorded_at) VALUES ($1, $2, $3, $4, $5, NOW())`,
        [id, temperature, ram_usage, storage_usage, battery],
      );
    }
    broadcast({ type: "NODE_HEARTBEAT", node: result.rows[0] });
    res.json({ success: true, node: result.rows[0] });
  } catch (error) {
    console.error("Error recording heartbeat:", error);
    res.status(500).json({ error: "Failed to record heartbeat" });
  }
});

app.get("/api/node-metrics/latest", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT DISTINCT ON (node_id) 
                node_id, 
                cpu_temp, 
                ram_usage, 
                storage_usage, 
                battery_level, 
                recorded_at
            FROM node_metrics 
            ORDER BY node_id, recorded_at DESC
        `);
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching node metrics:", error.message);
    res.json([]);
  }
});

app.get("/api/nodes/activity-summary", async (req, res) => {
  try {
    const requestedWindow = parseInt(req.query.windowHours, 10);
    const safeWindowHours = Number.isFinite(requestedWindow)
      ? Math.max(1, Math.min(requestedWindow, 168))
      : 24;

    const result = await pool.query(
      `SELECT
         (SELECT COUNT(*)
          FROM mesh_node_messages m
          WHERE m.message_timestamp >= NOW() - ($1::int * INTERVAL '1 hour')) AS messages_count,
         (SELECT COUNT(*)
          FROM mesh_node_audit_logs a
          WHERE a.event_timestamp >= NOW() - ($1::int * INTERVAL '1 hour')) AS actions_count`,
      [safeWindowHours],
    );

    const row = result.rows[0] || {};
    res.json({
      windowHours: safeWindowHours,
      messagesCount: parseInt(row.messages_count || 0, 10),
      actionsCount: parseInt(row.actions_count || 0, 10),
    });
  } catch (error) {
    console.error("Error fetching node activity summary:", error.message);
    res.status(500).json({ error: "Failed to fetch node activity summary" });
  }
});

app.get("/api/nodes/:id/messages", async (req, res) => {
  const { id } = req.params;
  const requestedPage = parseInt(req.query.page, 10);
  const requestedLimit = parseInt(req.query.limit, 10);
  const page =
    Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 100)
      : 20;
  const offset = (page - 1) * limit;

  const { msgType, status, from, to } = req.query;

  const filters = ["origin_node_id = $1"];
  const values = [id];
  let paramIndex = 2;

  if (msgType) {
    filters.push(`msg_type = $${paramIndex++}`);
    values.push(msgType);
  }

  if (status) {
    filters.push(`status = $${paramIndex++}`);
    values.push(status);
  }

  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) {
      filters.push(`message_timestamp >= $${paramIndex++}`);
      values.push(fromDate.toISOString());
    }
  }

  if (to) {
    const toDate = new Date(to);
    if (!Number.isNaN(toDate.getTime())) {
      filters.push(`message_timestamp <= $${paramIndex++}`);
      values.push(toDate.toISOString());
    }
  }

  const whereClause =
    filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "";

  try {
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM mesh_node_messages
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, values);
    const total = parseInt(countResult.rows[0]?.total || 0, 10);

    const listQuery = `
      SELECT
        id,
        origin_node_id,
        local_message_id,
        message_code,
        msg_type,
        source_node_id,
        destination_node_id,
        conversation_node_id,
        sender_local_user_id,
        sender_code,
        sender_first_name,
        sender_last_name,
        sender_role,
        content,
        status,
        priority,
        message_timestamp,
        uploaded_at
      FROM mesh_node_messages
      ${whereClause}
      ORDER BY message_timestamp DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const listValues = [...values, limit, offset];
    const listResult = await pool.query(listQuery, listValues);

    res.json({
      items: listResult.rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching node messages:", error.message);
    res.status(500).json({ error: "Failed to fetch node messages" });
  }
});

app.get("/api/nodes/:id/audit-logs", async (req, res) => {
  const { id } = req.params;
  const requestedPage = parseInt(req.query.page, 10);
  const requestedLimit = parseInt(req.query.limit, 10);
  const page =
    Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 100)
      : 20;
  const offset = (page - 1) * limit;

  const { action, role, from, to } = req.query;

  const filters = ["origin_node_id = $1"];
  const values = [id];
  let paramIndex = 2;

  if (action) {
    filters.push(`action = $${paramIndex++}`);
    values.push(action);
  }

  if (role) {
    filters.push(`user_role = $${paramIndex++}`);
    values.push(role);
  }

  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) {
      filters.push(`event_timestamp >= $${paramIndex++}`);
      values.push(fromDate.toISOString());
    }
  }

  if (to) {
    const toDate = new Date(to);
    if (!Number.isNaN(toDate.getTime())) {
      filters.push(`event_timestamp <= $${paramIndex++}`);
      values.push(toDate.toISOString());
    }
  }

  const whereClause =
    filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "";

  try {
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM mesh_node_audit_logs
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, values);
    const total = parseInt(countResult.rows[0]?.total || 0, 10);

    const listQuery = `
      SELECT
        id,
        origin_node_id,
        local_audit_id,
        local_user_id,
        user_code,
        user_role,
        user_first_name,
        user_last_name,
        action,
        target_type,
        target_id,
        ip_address,
        event_timestamp,
        uploaded_at
      FROM mesh_node_audit_logs
      ${whereClause}
      ORDER BY event_timestamp DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const listValues = [...values, limit, offset];
    const listResult = await pool.query(listQuery, listValues);

    res.json({
      items: listResult.rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching node audit logs:", error.message);
    res.status(500).json({ error: "Failed to fetch node audit logs" });
  }
});

// ============= MESSAGES =============
app.post("/api/messages", async (req, res) => {
  const { recipientId, recipientName, message, sentAt, via } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO messages (recipient_id, recipient_name, message, sent_at, via, created_at) VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
      [
        recipientId,
        recipientName,
        message,
        sentAt || new Date().toISOString(),
        via || "LoRa",
      ],
    );
    broadcast({ type: "NEW_MESSAGE", message: result.rows[0] });
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ error: "Failed to send message" });
  }
});

app.get("/api/messages", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT * FROM messages 
            ORDER BY created_at DESC 
            LIMIT 100
        `);
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching messages:", error.message);
    res.json([]);
  }
});

// ============= DASHBOARD STATS =============
app.get("/api/dashboard/stats", async (req, res) => {
  try {
    let distressCount = 0,
      activeEmergencies = 0,
      activeResponders = 0,
      onlineNodes = 0,
      totalNodes = 0;
    try {
      const distressResult = await pool.query(
        `SELECT COUNT(*) as count FROM distress_signals WHERE status IN ('active', 'pending', 'acknowledged') AND deleted = false`,
      );
      distressCount = parseInt(distressResult.rows[0].count || 0);
      const activeResult = await pool.query(
        `SELECT COUNT(*) as count FROM distress_signals WHERE status = 'active' AND deleted = false`,
      );
      activeEmergencies = parseInt(activeResult.rows[0].count || 0);
    } catch (e) {
      console.log("Distress signals stats error:", e.message);
    }
    try {
      const responderResult = await pool.query(
        `SELECT COUNT(*) as count FROM users WHERE role = 'rescuer' AND deleted = false`,
      );
      activeResponders = parseInt(responderResult.rows[0].count || 0);
    } catch (e) {
      console.log("Rescuers stats error:", e.message);
    }
    try {
      const nodeStats = await pool.query(
        `SELECT COUNT(*) as total, COUNT(CASE WHEN status = 'active' OR status = 'online' THEN 1 END) as online FROM nodes WHERE deleted = false`,
      );
      totalNodes = parseInt(nodeStats.rows[0].total || 0);
      onlineNodes = parseInt(nodeStats.rows[0].online || 0);
    } catch (e) {
      console.log("Nodes stats error:", e.message);
    }
    res.json({
      distressCount,
      activeEmergencies,
      activeResponders,
      onlineNodes,
      totalNodes,
    });
  } catch (error) {
    console.error("Error fetching stats:", error.message);
    res.json({
      distressCount: 0,
      activeEmergencies: 0,
      activeResponders: 0,
      onlineNodes: 0,
      totalNodes: 0,
    });
  }
});

// ============= USERS =============
app.get("/api/users", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT 
                id, 
                code, 
                first_name, 
                middle_name, 
                last_name, 
                age, 
                occupation, 
                blood_type, 
                address_encrypted as address, 
                phone_encrypted as phone, 
                role, 
                created_at, 
                (last_seen AT TIME ZONE 'UTC')::timestamp as last_seen, 
                team_id 
            FROM users 
            WHERE deleted = false 
            ORDER BY created_at DESC
        `);

    const decryptedUsers = result.rows.map((user) => ({
      ...user,
      phone: user.phone ? decrypt(user.phone) : null,
      address: user.address ? decrypt(user.address) : null,
    }));

    res.json(decryptedUsers);
  } catch (error) {
    console.error("Error fetching users:", error.message);
    res.json([]);
  }
});

app.get("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `
            SELECT 
                id, 
                code, 
                first_name, 
                middle_name, 
                last_name, 
                age, 
                occupation, 
                blood_type, 
                address_encrypted as address, 
                phone_encrypted as phone, 
                role, 
                created_at, 
                (last_seen AT TIME ZONE 'UTC')::timestamp as last_seen, 
                team_id,
                (SELECT name FROM rescue_teams WHERE id = users.team_id) as team_name
            FROM users 
            WHERE id = $1 AND deleted = false
        `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

app.put("/api/users/:id", async (req, res) => {
  const { id } = req.params;
  const {
    first_name,
    middle_name,
    last_name,
    age,
    occupation,
    blood_type,
    address,
    phone,
    role,
    team_id,
  } = req.body;

  try {
    let phoneHash = null;
    let phoneEncrypted = null;
    if (phone) {
      phoneHash = await bcrypt.hash(phone, 10);
      phoneEncrypted = encrypt(phone);
    }

    let addressEncrypted = address ? encrypt(address) : null;

    const result = await pool.query(
      `UPDATE users SET 
                first_name = COALESCE($1, first_name),
                middle_name = COALESCE($2, middle_name),
                last_name = COALESCE($3, last_name),
                age = COALESCE($4, age),
                occupation = COALESCE($5, occupation),
                blood_type = COALESCE($6, blood_type),
                address_encrypted = COALESCE($7, address_encrypted),
                phone_encrypted = COALESCE($8, phone_encrypted),
                phone_hash = COALESCE($9, phone_hash),
                role = COALESCE($10, role),
                team_id = COALESCE($11, team_id),
                updated_at = NOW()
            WHERE id = $12 AND deleted = false
            RETURNING id, code, first_name, middle_name, last_name, age, occupation, blood_type, address_encrypted as address, phone_encrypted as phone, role, team_id`,
      [
        first_name,
        middle_name,
        last_name,
        age,
        occupation,
        blood_type,
        addressEncrypted,
        phoneEncrypted,
        phoneHash,
        role,
        team_id,
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({ error: "Failed to update user" });
  }
});

// ============= HEALTH CHECK =============
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ============= WEB SOCKET SERVER =============
const server = app.listen(PORT, () => {
  console.log(
    `\n╔══════════════════════════════════════════════════════════════╗`,
  );
  console.log(
    `║                                                              ║`,
  );
  console.log(
    `║   🚀 ResQMesh Backend Server                                ║`,
  );
  console.log(
    `║                                                              ║`,
  );
  console.log(
    `║   Server: http://localhost:${PORT}                             ║`,
  );
  console.log(
    `║   API:    http://localhost:${PORT}/api                         ║`,
  );
  console.log(
    `║                                                              ║`,
  );
  console.log(
    `║   Tables:                                                    ║`,
  );
  console.log(
    `║   - rescue_teams (rescue teams)                             ║`,
  );
  console.log(
    `║   - users (includes rescuers)                               ║`,
  );
  console.log(
    `║   - distress_signals                                        ║`,
  );
  console.log(
    `║   - assignments                                             ║`,
  );
  console.log(
    `║   - rescuer_locations (GPS tracking)                        ║`,
  );
  console.log(
    `║   - rescuer_sessions (active sessions)                      ║`,
  );
  console.log(
    `║   - nodes + node_metrics                                    ║`,
  );
  console.log(
    `║                                                              ║`,
  );
  console.log(
    `╚══════════════════════════════════════════════════════════════╝\n`,
  );
});

const wss = new WebSocket.Server({ server });
const clients = new Set();

wss.on("connection", (ws) => {
  console.log("🔌 WebSocket client connected");
  clients.add(ws);
  ws.on("close", () => clients.delete(ws));
});

function broadcast(data) {
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// ============= TEAM LOCATION BROADCAST =============
async function broadcastTeamLocations() {
  try {
    const result = await pool.query(`
            SELECT 
                rt.id, 
                rt.name,
                (
                    SELECT rl.latitude
                    FROM rescuer_locations rl
                    JOIN users u ON rl.rescuer_id = u.id
                    WHERE u.team_id = rt.id AND u.role = 'rescuer' AND u.deleted = false
                    ORDER BY rl.recorded_at DESC
                    LIMIT 1
                ) as lat,
                (
                    SELECT rl.longitude
                    FROM rescuer_locations rl
                    JOIN users u ON rl.rescuer_id = u.id
                    WHERE u.team_id = rt.id AND u.role = 'rescuer' AND u.deleted = false
                    ORDER BY rl.recorded_at DESC
                    LIMIT 1
                ) as lng
            FROM rescue_teams rt
            WHERE rt.deleted = false
        `);

    result.rows.forEach((team) => {
      if (team.lat && team.lng) {
        broadcast({
          type: "TEAM_LOCATION_UPDATE",
          team: {
            id: team.id,
            name: team.name,
            lat: parseFloat(team.lat),
            lng: parseFloat(team.lng),
          },
        });
      }
    });
  } catch (error) {
    console.error("Error broadcasting team locations:", error);
  }
}

// Run every 30 seconds
setInterval(broadcastTeamLocations, 30000);
console.log("📍 Team location broadcast service started (every 30 seconds)");
