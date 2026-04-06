// encrypt-phones.js - Run this once to encrypt existing phone numbers
require('dotenv').config();
const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

const ENCRYPTION_KEY_BASE64 = process.env.ENCRYPTION_KEY;
const IV_LENGTH = 16;
const ENCRYPTION_KEY = Buffer.from(ENCRYPTION_KEY_BASE64, 'base64');

function encrypt(text) {
    if (!text) return null;
    try {
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
        console.error('Encryption error:', error);
        return text;
    }
}

async function encryptPhones() {
    try {
        // Get all users with plain text phone numbers
        const result = await pool.query(`
            SELECT id, phone_encrypted 
            FROM users 
            WHERE phone_encrypted IS NOT NULL 
            AND phone_encrypted != ''
            AND phone_encrypted NOT LIKE '%:%'
        `);
        
        console.log(`Found ${result.rows.length} users with plain text phones`);
        
        for (const user of result.rows) {
            const plainPhone = user.phone_encrypted;
            const encryptedPhone = encrypt(plainPhone);
            
            await pool.query(`
                UPDATE users 
                SET phone_encrypted = $1 
                WHERE id = $2
            `, [encryptedPhone, user.id]);
            
            console.log(`✅ Encrypted phone for user ID: ${user.id}`);
        }
        
        console.log('🎉 All phone numbers encrypted successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

encryptPhones();