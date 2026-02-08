import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import { db, sqlite } from '../db';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'silvera-v2-secret-key';

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    
    // Check if user exists
    const existing = sqlite.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const id = uuid();
    const hashedPassword = await bcrypt.hash(password, 10);
    
    sqlite.prepare(`
      INSERT INTO users (id, email, password, name, phone, role)
      VALUES (?, ?, ?, ?, ?, 'customer')
    `).run(id, email, hashedPassword, name, phone);

    const token = jwt.sign({ userId: id, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });
    
    res.status(201).json({ 
      message: 'Registration successful',
      token,
      user: { id, email, name, role: 'customer' }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user: any = sqlite.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ 
      token,
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get('/me', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'No token provided' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);
    
    const user: any = sqlite.prepare('SELECT id, email, name, phone, role, avatar FROM users WHERE id = ?').get(decoded.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({ user });
  } catch (error: any) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// Update profile
router.put('/profile', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'No token provided' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);
    
    const { name, phone, avatar } = req.body;
    
    sqlite.prepare(`
      UPDATE users SET name = ?, phone = ?, avatar = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(name, phone, avatar, decoded.userId);

    res.json({ message: 'Profile updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
