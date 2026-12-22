require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Pool } = require('pg');
const { rateLimit } = require('express-rate-limit');

const app = express();
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'true'
        ? { rejectUnauthorized: true }
        : undefined
});

app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*'
}));
app.use(express.json({ limit: '10kb' }));

const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false
});

async function initializeDatabase() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id BIGSERIAL PRIMARY KEY,
            username VARCHAR(24) NOT NULL,
            username_lower VARCHAR(24) UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id BIGSERIAL PRIMARY KEY,
            user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT UNIQUE NOT NULL,
            expires_at TIMESTAMPTZ NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS sessions_user_idx
        ON sessions(user_id);
    `);
}

function createToken() {
    return crypto.randomBytes(32).toString('hex');
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

async function createSession(userId) {
    const token = createToken();

    await pool.query(
        `INSERT INTO sessions(user_id, token_hash, expires_at)
         VALUES($1, $2, NOW() + INTERVAL '30 days')`,
        [userId, hashToken(token)]
    );

    return token;
}

async function authenticate(req, res, next) {
    try {
        const token = req.headers.authorization?.replace(/^Bearer /, '');

        if (!token || !/^[a-f0-9]{64}$/.test(token)) {
            return res.status(401).json({ error: 'unauthorized' });
        }

        const result = await pool.query(
            `SELECT users.id, users.username
             FROM sessions
             JOIN users ON users.id = sessions.user_id
             WHERE sessions.token_hash = $1
             AND sessions.expires_at > NOW()`,
            [hashToken(token)]
        );

        if (!result.rowCount) {
            return res.status(401).json({ error: 'session_expired' });
        }

        req.user = result.rows[0];
        next();
    } catch (error) {
        next(error);
    }
}

app.get('/api/health', (req, res) => {
    res.json({
        status: 'online',
        service: 'CHICKEN GUN PUBLIC',
        version: '2.0.0'
    });
});

app.post('/api/auth/register', authLimit, async (req, res, next) => {
    try {
        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');

        if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
            return res.status(400).json({ error: 'invalid_username' });
        }

        if (password.length < 10 || password.length > 72) {
            return res.status(400).json({
                error: 'password_must_be_10_to_72_chars'
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO users(username, username_lower, password_hash)
             VALUES($1, $2, $3)
             ON CONFLICT(username_lower) DO NOTHING
             RETURNING id, username, created_at`,
            [username, username.toLowerCase(), passwordHash]
        );

        if (!result.rowCount) {
            return res.status(409).json({ error: 'username_taken' });
        }

        const user = result.rows[0];
        const token = await createSession(user.id);

        res.status(201).json({
            status: 'registered',
            user,
            token
        });
    } catch (error) {
        next(error);
    }
});

app.post('/api/auth/login', authLimit, async (req, res, next) => {
    try {
        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');

        const result = await pool.query(
            `SELECT id, username, password_hash
             FROM users WHERE username_lower = $1`,
            [username.toLowerCase()]
        );

        if (!result.rowCount ||
            !(await bcrypt.compare(password, result.rows[0].password_hash))) {
            return res.status(401).json({ error: 'invalid_credentials' });
        }

        const user = result.rows[0];
        const token = await createSession(user.id);

        res.json({
            status: 'logged_in',
            user: { id: user.id, username: user.username },
            token
        });
    } catch (error) {
        next(error);
    }
});

app.get('/api/auth/me', authenticate, (req, res) => {
    res.json({ user: req.user });
});

app.post('/api/auth/logout', authenticate, async (req, res, next) => {
    try {
        const token = req.headers.authorization.replace(/^Bearer /, '');

        await pool.query(
            'DELETE FROM sessions WHERE token_hash = $1',
            [hashToken(token)]
        );

        res.json({ status: 'logged_out' });
    } catch (error) {
        next(error);
    }
});

app.use((error, req, res, next) => {
    console.error(error.message);
    res.status(500).json({ error: 'internal_server_error' });
});

const port = Number(process.env.PORT || 3088);

initializeDatabase()
    .then(() => {
        app.listen(port, '0.0.0.0', () => {
            console.log(`CHICKEN GUN PUBLIC listening on ${port}`);
        });
    })
    .catch(error => {
        console.error('Database initialization failed:', error.message);
        process.exit(1);
    });
