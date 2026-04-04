const bcrypt = require("bcrypt");
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "ecofy_db",
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

async function createSuperAdmin() {
  try {
    console.log("Creating super admin account...");

    // Hash password
    const password = "Admin123";
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert super admin
    const result = await pool.query(
      `INSERT INTO admin_users (
                username, email, password_hash, role,
                can_manage_users, can_manage_challenges, can_review_fraud,
                can_manage_partners, can_view_analytics
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (username) 
            DO UPDATE SET 
                password_hash = EXCLUDED.password_hash,
                email = EXCLUDED.email
            RETURNING admin_id, username, email, role`,
      [
        "superadmin",
        "admin@ecofy.com",
        hashedPassword,
        "super_admin",
        true, // can_manage_users
        true, // can_manage_challenges
        true, // can_review_fraud
        true, // can_manage_partners
        true, // can_view_analytics
      ],
    );

    console.log(" Super admin created successfully!");
    console.log("\n Login Credentials:");
    console.log("Username: superadmin");
    console.log("Email: admin@ecofy.com");
    console.log("Password:Admin123");

    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error(" Error creating super admin:", error);
    process.exit(1);
  }
}

createSuperAdmin();
