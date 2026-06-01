const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const cors = require('cors');
const db = require('./database');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.JWT_SECRET || 'kodbank_secret_key_123';

app.get('/api/ping', (req, res) => res.json({ status: 'ok' }));
app.use(express.json());
app.use(cookieParser());
app.use(cors({ 
    origin: function(origin, callback) {
        if (!origin || /^http:\/\/localhost:\d+$/.test(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    }, 
    credentials: true 
}));

// Register Endpoint
app.post('/api/register', async (req, res) => {
    const { name, email, password, initialBalance } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(
            `INSERT INTO Bank_Users (customer_name, email_id, customer_password, balance) VALUES (?, ?, ?, ?)`,
            [name, email, hashedPassword, initialBalance || 0],
            function (err) {
                if (err) return res.status(400).json({ error: 'User already exists or invalid data' });
                res.status(201).json({ message: 'User registered successfully', customerId: this.lastID });
            }
        );
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Login Endpoint
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get(`SELECT * FROM Bank_Users WHERE email_id = ?`, [email], async (err, user) => {
        if (err || !user) return res.status(401).json({ error: 'Invalid credentials' });

        const match = await bcrypt.compare(password, user.customer_password);
        if (!match) return res.status(401).json({ error: 'Invalid credentials' });

        const expiryDate = new Date();
        expiryDate.setHours(expiryDate.getHours() + 1); // 1 hour expiry
        const expiryTimestamp = expiryDate.toISOString();

        const token = jwt.sign({ customerId: user.customer_id }, SECRET_KEY, { expiresIn: '1h' });

        // Store token in DB as requested
        db.run(
            `INSERT INTO Bank_User_JWT (token_value, customer_id, expiry) VALUES (?, ?, ?)`,
            [token, user.customer_id, expiryTimestamp],
            function (err) {
                if (err) return res.status(500).json({ error: 'Failed to store token' });

                res.cookie('token', token, {
                    httpOnly: true,
                    secure: false, // Set to true in production with HTTPS
                    sameSite: 'strict',
                    maxAge: 3600000 // 1 hour
                });

                res.json({ message: 'Login successful', customerName: user.customer_name });
            }
        );
    });
});

// Session Verification Endpoint
app.get('/api/verify', (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'No session' });
    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        db.get(`SELECT customer_name FROM Bank_Users WHERE customer_id = ?`, [decoded.customerId], (err, user) => {
            if (err || !user) return res.status(401).json({ error: 'User not found' });
            res.json({ customerName: user.customer_name });
        });
    } catch (err) {
        res.status(401).json({ error: 'Invalid session' });
    }
});

// Balance Check Endpoint (Password Protected)
app.post('/api/balance', (req, res) => {
    const token = req.cookies.token;
    const { password } = req.body;

    if (!token) return res.status(401).json({ error: 'No token provided' });
    if (!password) return res.status(400).json({ error: 'Password is required' });

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        const customerId = decoded.customerId;

        // 1. Verify against Bank_User_JWT table
        db.get(
            `SELECT * FROM Bank_User_JWT WHERE token_value = ? AND customer_id = ?`,
            [token, customerId],
            (err, tokenRecord) => {
                if (err || !tokenRecord) return res.status(401).json({ error: 'Session invalid' });

                // Check expiry timestamp
                const currentTimestamp = new Date().toISOString();
                if (currentTimestamp > tokenRecord.expiry) {
                    return res.status(401).json({ error: 'Session expired' });
                }

                // 2. Fetch user and verify password
                db.get(`SELECT * FROM Bank_Users WHERE customer_id = ?`, [customerId], async (err, user) => {
                    if (err || !user) return res.status(404).json({ error: 'User not found' });

                    const match = await bcrypt.compare(password, user.customer_password);
                    if (!match) return res.status(401).json({ error: 'Incorrect password' });

                    // 3. Output result
                    res.json({ balance: user.balance, customerName: user.customer_name });
                });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid session signature' });
    }
});

// Money Transfer Endpoint (Atomic Transaction)
app.post('/api/transfer', (req, res) => {
    const token = req.cookies.token;
    const { recipientEmail, amount } = req.body;
    const transferAmount = parseFloat(amount);

    console.log(`Transfer attempt: $${transferAmount} to ${recipientEmail}`);

    if (!token) return res.status(401).json({ error: 'No session' });
    if (!recipientEmail || isNaN(transferAmount) || transferAmount <= 0) {
        return res.status(400).json({ error: 'Invalid recipient or amount' });
    }

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        const senderId = decoded.customerId;

        // Verify sender session in DB
        db.get(
            `SELECT * FROM Bank_User_JWT WHERE token_value = ? AND customer_id = ?`,
            [token, senderId],
            (err, tokenRecord) => {
                if (err || !tokenRecord) {
                    console.error('Transfer Error: Session not found in DB');
                    return res.status(401).json({ error: 'Session invalid' });
                }

                // Check sender identity and balance
                db.get(`SELECT balance, customer_name FROM Bank_Users WHERE customer_id = ?`, [senderId], (err, sender) => {
                    if (err || !sender) {
                        console.error('Transfer Error: Sender not found');
                        return res.status(404).json({ error: 'Sender not found' });
                    }

                    if (sender.balance < transferAmount) {
                        console.error(`Transfer Error: Funds insufficent. Balance: ${sender.balance}, Attempted: ${transferAmount}`);
                        return res.status(400).json({ error: `Insufficient funds. Current balance: $${sender.balance}` });
                    }

                    // Check recipient
                    db.get(`SELECT customer_id FROM Bank_Users WHERE email_id = ?`, [recipientEmail], (err, recipient) => {
                        if (err || !recipient) {
                            console.error(`Transfer Error: Recipient ${recipientEmail} not found`);
                            return res.status(404).json({ error: 'Recipient email not found' });
                        }

                        if (recipient.customer_id === senderId) {
                            return res.status(400).json({ error: 'Cannot transfer to your own account' });
                        }

                        // Atomic Transaction with Chained Callbacks
                        db.serialize(() => {
                            db.run("BEGIN TRANSACTION", (err) => {
                                if (err) {
                                    console.error('Begin transaction failed:', err);
                                    return res.status(500).json({ error: 'Transaction start failed' });
                                }

                                db.run(`UPDATE Bank_Users SET balance = balance - ? WHERE customer_id = ?`, [transferAmount, senderId], (err) => {
                                    if (err) {
                                        console.error('Sender update failed:', err);
                                        db.run("ROLLBACK");
                                        return res.status(500).json({ error: 'Sender update failed' });
                                    }

                                    db.run(`UPDATE Bank_Users SET balance = balance + ? WHERE customer_id = ?`, [transferAmount, recipient.customer_id], (err) => {
                                        if (err) {
                                            console.error('Recipient update failed:', err);
                                            db.run("ROLLBACK");
                                            return res.status(500).json({ error: 'Recipient update failed' });
                                        }

                                        db.run("COMMIT", (err) => {
                                            if (err) {
                                                console.error('Commit failed:', err);
                                                db.run("ROLLBACK");
                                                return res.status(500).json({ error: 'Commit failed' });
                                            }

                                            // Record in history table
                                            const timestamp = new Date().toLocaleString();
                                            db.run(
                                                `INSERT INTO Transfers (sender_id, recipient_email, amount, timestamp) VALUES (?, ?, ?, ?)`,
                                                [senderId, recipientEmail, transferAmount, timestamp],
                                                (err) => {
                                                    if (err) console.error('History record failed:', err);
                                                    console.log(`SUCCESS: $${transferAmount} sent to ${recipientEmail}`);
                                                    res.json({ message: `Successfully transferred $${transferAmount} to ${recipientEmail}`, newBalance: sender.balance - transferAmount });
                                                }
                                            );
                                        });
                                    });
                                });
                            });
                        });
                    });
                });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid session' });
    }
});

// Transaction History Endpoint
app.get('/api/history', (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'No session' });

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        const customerId = decoded.customerId;

        db.all(
            `SELECT * FROM Transfers WHERE sender_id = ? ORDER BY transfer_id DESC LIMIT 10`,
            [customerId],
            (err, rows) => {
                if (err) return res.status(500).json({ error: 'Failed to fetch history' });
                res.json({ history: rows });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid session' });
    }
});

// Logout Endpoint
app.post('/api/logout', (req, res) => {
    const token = req.cookies.token;
    if (token) {
        db.run(`DELETE FROM Bank_User_JWT WHERE token_value = ?`, [token]);
    }
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
});

// AI Chat Proxy Endpoint
app.post('/api/ai/chat', async (req, res) => {
    const { messages } = req.body;

    try {
        // Primary model: GPT-OSS-20B as requested
        // Fallback: Zephyr-7B (very reliable on free tier)
        const models = ["openai/gpt-oss-20b", "mistralai/Mistral-7B-Instruct-v0.3", "HuggingFaceH4/zephyr-7b-beta"];
        let lastError = null;

        for (const model of models) {
            try {
                const API_URL = `https://api-inference.huggingface.co/models/${model}`;
                console.log(`Attempting AI response with model: ${model}...`);

                const response = await axios.post(
                    API_URL,
                    { inputs: messages[messages.length - 1].content },
                    {
                        headers: {
                            "Content-Type": "application/json",
                            ...(process.env.HF_API_KEY ? { "Authorization": `Bearer ${process.env.HF_API_KEY}` } : {})
                        },
                        timeout: 15000 // 15 seconds per attempt
                    }
                );

                if (response.data && (response.data[0]?.generated_text || response.data.generated_text)) {
                    let reply = response.data[0]?.generated_text || response.data.generated_text;
                    // Clean up: remove the prompt if it's mirrored
                    const cleanedReply = reply.replace(messages[messages.length - 1].content, "").trim();
                    console.log(`Success with ${model}`);
                    return res.json({ reply: cleanedReply || reply });
                }
            } catch (err) {
                console.warn(`Model ${model} failed:`, err.message);
                lastError = err;
                // Continue to next model
            }
        }

        throw lastError || new Error("All models failed");
    } catch (err) {
        console.error('AI Proxy Error:', err.message);
        res.status(500).json({ error: 'The AI brain is currently overwhelmed. Please try again in a moment!' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
