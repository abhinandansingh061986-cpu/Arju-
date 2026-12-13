import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  calculateWeightPrice,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  UserProfile,
} from '../src/types/store';
import { hashSecret, readDB, UPLOAD_DIR, verifySecret, writeDB } from './db';
import {
  checkSupabaseHealth,
  getAdminClient,
  getPublicClient,
  getUserClient,
  isSupabaseConfigured,
  seedSupabaseIfEmpty,
} from './supabase';

dotenv.config();

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  uid: string;
  role: 'customer' | 'admin';
  email: string;
  exp: number;
  accessToken?: string;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

async function extractAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const rawToken = header.slice(7).trim();
    const localPayload = verifyToken(rawToken);
    if (localPayload) {
      req.auth = localPayload;
      next();
      return;
    }

    if (isSupabaseConfigured()) {
      const pub = getPublicClient();
      if (pub) {
        try {
          const { data, error } = await pub.auth.getUser(rawToken);
          if (!error && data.user) {
            let role: 'customer' | 'admin' = 'customer';
            const userClient = getAdminClient() || getUserClient(rawToken);
            if (userClient) {
              const { data: prof } = await userClient
                .from('profiles')
                .select('role')
                .eq('id', data.user.id)
                .maybeSingle();
              if (prof?.role === 'admin') role = 'admin';
            }
            req.auth = {
              uid: data.user.id,
              role,
              email: data.user.email || '',
              exp: Date.now() + 3600_000,
              accessToken: rawToken,
            };
          }
        } catch {
          // Ignore invalid Supabase token
        }
      }
    }
  }
  next();
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  next();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildFallbackProfile(supaUser: {
  id: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
}): UserProfile {
  const meta = supaUser.user_metadata || {};
  return {
    id: supaUser.id,
    full_name: String(meta.full_name || supaUser.email?.split('@')[0] || 'Customer'),
    email: supaUser.email || '',
    mobile_number: String(meta.mobile_number || ''),
    role: 'customer',
    created_at: supaUser.created_at || new Date().toISOString(),
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '6mb' }));
  app.use(extractAuth);

  // ============================================================
  // HEALTH & SUPABASE CONNECTION STATUS
  // ============================================================
  app.get('/api/health', async (_req, res) => {
    const supabase = await checkSupabaseHealth();
    res.json({ ok: true, supabase });
  });

  // ============================================================
  // SECURE FILE UPLOADS (PNG/JPG/WEBP ONLY, CONFINED TO UPLOAD_DIR)
  // ============================================================
  app.post('/api/uploads', (req: AuthedRequest, res) => {
    const { dataUrl, filename } = req.body as { dataUrl?: string; filename?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPG, or WEBP images are supported.' });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
      return;
    }

    const safePrefix = slugify(String(filename || 'cake').slice(0, 24)) || 'cake';
    const outName = `${safePrefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolved = path.resolve(UPLOAD_DIR, outName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(resolved, buffer);
    res.json({ url: `/api/uploads/${outName}` });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const clean = path.basename(req.params.filename);
    const resolved = path.resolve(UPLOAD_DIR, clean);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // ============================================================
  // PUBLIC STOREFRONT BOOTSTRAP
  // ============================================================
  app.get('/api/bootstrap', async (_req, res) => {
    const gatewayConfigured = Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    );

    const health = await checkSupabaseHealth();
    if (health.schemaReady) {
      if (health.hasServiceRoleKey) {
        await seedSupabaseIfEmpty().catch(() => {});
      }

      const client = getAdminClient() || getPublicClient();
      if (client) {
        const [catsRes, prodsRes, bansRes, revsRes, settingsRes] = await Promise.all([
          client.from('categories').select('*').eq('is_active', true).order('display_order'),
          client.from('products').select('*').eq('is_active', true),
          client.from('banners').select('*').eq('is_active', true).order('display_order'),
          client.from('reviews').select('*').eq('is_approved', true),
          client.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
        ]);

        if (!catsRes.error && !prodsRes.error) {
          const categories = catsRes.data || [];
          const productsRaw = (prodsRes.data || []) as Product[];
          const catMap = new Map(categories.map((c) => [c.id, c]));
          const enrichedProducts: Product[] = productsRaw.map((p) => {
            const cat = catMap.get(p.category_id);
            return {
              ...p,
              base_price: Number(p.base_price),
              discount_price: p.discount_price !== null ? Number(p.discount_price) : null,
              rating_avg: Number(p.rating_avg || 0),
              category_name: cat?.name || 'Signature Cake',
              category_slug: cat?.slug || 'signature',
            };
          });

          const prodMap = new Map(productsRaw.map((p) => [p.id, p]));
          const approvedReviews = (revsRes.data || []).map((r) => ({
            ...r,
            product_name: prodMap.get(r.product_id)?.name,
            product_slug: prodMap.get(r.product_id)?.slug,
          }));

          const fallbackDb = readDB();
          const storeSettings = settingsRes.data || fallbackDb.store_settings;

          res.json({
            categories,
            products: enrichedProducts,
            banners: bansRes.data || [],
            reviews: approvedReviews,
            settings: {
              ...storeSettings,
              free_delivery_threshold: Number(storeSettings.free_delivery_threshold ?? 999),
              delivery_charge: Number(storeSettings.delivery_charge ?? 79),
              gateway_configured: gatewayConfigured,
              razorpay_key_id: gatewayConfigured ? process.env.RAZORPAY_KEY_ID : '',
            },
          });
          return;
        }
      }
    }

    const db = readDB();
    const catMap = new Map(db.categories.map((c) => [c.id, c]));
    const enrichedProducts: Product[] = db.products
      .filter((p) => p.is_active)
      .map((p) => {
        const cat = catMap.get(p.category_id);
        return {
          ...p,
          category_name: cat?.name || 'Signature Cake',
          category_slug: cat?.slug || 'signature',
        };
      });

    const prodMap = new Map(db.products.map((p) => [p.id, p]));
    const approvedReviews = db.reviews
      .filter((r) => r.is_approved)
      .map((r) => ({
        ...r,
        product_name: prodMap.get(r.product_id)?.name,
        product_slug: prodMap.get(r.product_id)?.slug,
      }));

    res.json({
      categories: db.categories
        .filter((c) => c.is_active)
        .sort((a, b) => a.display_order - b.display_order),
      products: enrichedProducts,
      banners: db.banners
        .filter((b) => b.is_active)
        .sort((a, b) => a.display_order - b.display_order),
      reviews: approvedReviews,
      settings: {
        ...db.store_settings,
        gateway_configured: gatewayConfigured,
        razorpay_key_id: gatewayConfigured ? process.env.RAZORPAY_KEY_ID : '',
      },
    });
  });

  // ============================================================
  // CUSTOMER AUTHENTICATION & ACCOUNT (SUPABASE AUTH)
  // ============================================================
  app.post('/api/auth/register', async (req, res) => {
    const { full_name, email, mobile_number, password } = req.body as {
      full_name?: string;
      email?: string;
      mobile_number?: string;
      password?: string;
    };

    if (!full_name?.trim() || !email?.trim() || !mobile_number?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'All fields are required and password must be at least 6 characters.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      const pub = getPublicClient();
      if (!pub) {
        res.status(500).json({ error: 'Supabase client could not be initialized.' });
        return;
      }
      const { data, error } = await pub.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: full_name.trim(),
            mobile_number: mobile_number.trim(),
          },
        },
      });

      if (error) {
        const status = error.message.toLowerCase().includes('already') ? 409 : 400;
        res.status(status).json({ error: error.message });
        return;
      }

      if (!data.user) {
        res.status(400).json({ error: 'Could not create user account.' });
        return;
      }

      if (!data.session) {
        res.json({
          requiresEmailConfirmation: true,
          message:
            'Account created in Supabase! Please check your email inbox to confirm your account before signing in.',
        });
        return;
      }

      const userClient = getUserClient(data.session.access_token);
      if (userClient) {
        try {
          await userClient.from('profiles').upsert(
            {
              id: data.user.id,
              full_name: full_name.trim(),
              email: cleanEmail,
              mobile_number: mobile_number.trim(),
              role: 'customer',
            },
            { onConflict: 'id' }
          );
        } catch {
          // Trigger handles profile creation when schema is initialized
        }
      }

      res.json({
        token: data.session.access_token,
        user: buildFallbackProfile(data.user),
      });
      return;
    }

    const db = readDB();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newUser = {
      id: `usr-${crypto.randomUUID()}`,
      full_name: full_name.trim(),
      email: cleanEmail,
      mobile_number: mobile_number.trim(),
      role: 'customer' as const,
      password_hash: hashSecret(password),
      created_at: new Date().toISOString(),
    };

    db.users.push(newUser);
    writeDB(db);

    const token = signToken({ uid: newUser.id, role: 'customer', email: newUser.email });
    const { password_hash: _ph, ...safeUser } = newUser;
    res.json({ token, user: safeUser });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      const pub = getPublicClient();
      if (!pub) {
        res.status(500).json({ error: 'Supabase client could not be initialized.' });
        return;
      }

      const { data, error } = await pub.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.session || !data.user) {
        res.status(401).json({ error: error?.message || 'Invalid email or password.' });
        return;
      }

      let profile = buildFallbackProfile(data.user);
      const userClient = getUserClient(data.session.access_token);
      if (userClient) {
        const { data: prof } = await userClient
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();
        if (prof) {
          profile = prof as UserProfile;
        }
      }

      res.json({ token: data.session.access_token, user: profile });
      return;
    }

    const db = readDB();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !verifySecret(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ uid: user.id, role: user.role, email: user.email });
    const { password_hash: _ph, ...safeUser } = user;
    res.json({ token, user: safeUser });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email?.trim()) {
      res.status(400).json({ error: 'Please enter your registered email address.' });
      return;
    }

    if (isSupabaseConfigured()) {
      const pub = getPublicClient();
      if (pub) {
        const { error } = await pub.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json({
          message:
            'If an account exists for that email, Supabase has sent a password reset link to your inbox.',
        });
        return;
      }
    }

    res.json({
      message:
        'Password reset emails require an outbound SMTP service configured on your server. Please contact the store administrator or update your password from My Account once signed in.',
    });
  });

  app.get('/api/auth/me', requireUser, async (req: AuthedRequest, res) => {
    if (req.auth!.role === 'admin' && req.auth!.uid === 'admin-root') {
      res.json({
        user: {
          id: 'admin-root',
          full_name: 'Store Administrator',
          email: req.auth!.email,
          mobile_number: '',
          role: 'admin',
          created_at: new Date().toISOString(),
        },
        wishlist: [],
      });
      return;
    }

    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const { data: userResp } = await userClient.auth.getUser(req.auth!.accessToken);
        const { data: prof } = await userClient
          .from('profiles')
          .select('*')
          .eq('id', req.auth!.uid)
          .maybeSingle();
        const { data: wl } = await userClient
          .from('wishlists')
          .select('product_ids')
          .eq('user_id', req.auth!.uid)
          .maybeSingle();

        const userObj =
          (prof as UserProfile | null) ||
          (userResp.user ? buildFallbackProfile(userResp.user) : null);

        if (!userObj) {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }

        res.json({
          user: userObj,
          wishlist: Array.isArray(wl?.product_ids) ? wl.product_ids : [],
        });
        return;
      }
    }

    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.uid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const { password_hash: _ph, ...safeUser } = user;
    res.json({
      user: safeUser,
      wishlist: db.wishlists[user.id] || [],
    });
  });

  app.put('/api/account/profile', requireUser, async (req: AuthedRequest, res) => {
    const { full_name, mobile_number } = req.body as {
      full_name?: string;
      mobile_number?: string;
    };

    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const updates: Record<string, string> = {};
        if (full_name?.trim()) updates.full_name = full_name.trim();
        if (mobile_number?.trim()) updates.mobile_number = mobile_number.trim();

        const { data, error } = await userClient
          .from('profiles')
          .update(updates)
          .eq('id', req.auth!.uid)
          .select('*')
          .maybeSingle();

        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json({ user: data });
        return;
      }
    }

    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.uid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (full_name?.trim()) user.full_name = full_name.trim();
    if (mobile_number?.trim()) user.mobile_number = mobile_number.trim();
    writeDB(db);
    const { password_hash: _ph, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  app.post('/api/account/password', requireUser, async (req: AuthedRequest, res) => {
    const { current_password, new_password } = req.body as {
      current_password?: string;
      new_password?: string;
    };
    if (!current_password || !new_password || new_password.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const pub = getPublicClient();
      const userClient = getUserClient(req.auth!.accessToken);
      if (pub && userClient) {
        const { error: verifyErr } = await pub.auth.signInWithPassword({
          email: req.auth!.email,
          password: current_password,
        });
        if (verifyErr) {
          res.status(401).json({ error: 'Current password is incorrect.' });
          return;
        }
        const { error: updErr } = await userClient.auth.updateUser({ password: new_password });
        if (updErr) {
          res.status(400).json({ error: updErr.message });
          return;
        }
        res.json({ ok: true });
        return;
      }
    }

    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.uid);
    if (!user || !verifySecret(current_password, user.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    user.password_hash = hashSecret(new_password);
    writeDB(db);
    res.json({ ok: true });
  });

  app.get('/api/account/addresses', requireUser, async (req: AuthedRequest, res) => {
    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const { data, error } = await userClient
          .from('addresses')
          .select('*')
          .eq('user_id', req.auth!.uid)
          .order('created_at', { ascending: false });
        if (!error) {
          res.json(data || []);
          return;
        }
      }
    }

    const db = readDB();
    res.json(db.addresses.filter((a) => a.user_id === req.auth!.uid));
  });

  app.post('/api/account/addresses', requireUser, async (req: AuthedRequest, res) => {
    const { label, full_name, mobile_number, address_line, city, state, pin_code } = req.body;
    if (!full_name || !mobile_number || !address_line || !city || !state || !pin_code) {
      res.status(400).json({ error: 'All address fields are required.' });
      return;
    }

    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const { count } = await userClient
          .from('addresses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', req.auth!.uid);

        const addr = {
          id: `addr-${crypto.randomUUID()}`,
          user_id: req.auth!.uid,
          label: String(label || 'Home'),
          full_name: String(full_name).trim(),
          mobile_number: String(mobile_number).trim(),
          address_line: String(address_line).trim(),
          city: String(city).trim(),
          state: String(state).trim(),
          pin_code: String(pin_code).trim(),
          is_default: (count || 0) === 0,
        };
        const { data, error } = await userClient.from('addresses').insert(addr).select('*').single();
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json(data);
        return;
      }
    }

    const db = readDB();
    const addr = {
      id: `addr-${crypto.randomUUID()}`,
      user_id: req.auth!.uid,
      label: String(label || 'Home'),
      full_name: String(full_name).trim(),
      mobile_number: String(mobile_number).trim(),
      address_line: String(address_line).trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      pin_code: String(pin_code).trim(),
      is_default: db.addresses.filter((a) => a.user_id === req.auth!.uid).length === 0,
    };
    db.addresses.push(addr);
    writeDB(db);
    res.json(addr);
  });

  app.delete('/api/account/addresses/:id', requireUser, async (req: AuthedRequest, res) => {
    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        await userClient
          .from('addresses')
          .delete()
          .eq('id', req.params.id)
          .eq('user_id', req.auth!.uid);
        res.json({ ok: true });
        return;
      }
    }

    const db = readDB();
    db.addresses = db.addresses.filter(
      (a) => !(a.id === req.params.id && a.user_id === req.auth!.uid)
    );
    writeDB(db);
    res.json({ ok: true });
  });

  app.put('/api/account/wishlist', requireUser, async (req: AuthedRequest, res) => {
    const { productIds } = req.body as { productIds?: string[] };
    if (!Array.isArray(productIds)) {
      res.status(400).json({ error: 'Invalid wishlist.' });
      return;
    }

    const trimmed = productIds.slice(0, 100);

    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const { error } = await userClient
          .from('wishlists')
          .upsert(
            { user_id: req.auth!.uid, product_ids: trimmed, updated_at: new Date().toISOString() },
            { onConflict: 'user_id' }
          );
        if (!error) {
          res.json({ wishlist: trimmed });
          return;
        }
      }
    }

    const db = readDB();
    db.wishlists[req.auth!.uid] = trimmed;
    writeDB(db);
    res.json({ wishlist: db.wishlists[req.auth!.uid] });
  });

  app.get('/api/account/orders', requireUser, async (req: AuthedRequest, res) => {
    if (req.auth!.accessToken && isSupabaseConfigured()) {
      const userClient = getUserClient(req.auth!.accessToken);
      if (userClient) {
        const { data, error } = await userClient
          .from('orders')
          .select('*')
          .eq('user_id', req.auth!.uid)
          .order('created_at', { ascending: false });
        if (!error) {
          res.json(data || []);
          return;
        }
      }
    }

    const db = readDB();
    const orders = db.orders
      .filter((o) => o.user_id === req.auth!.uid)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    res.json(orders);
  });

  // ============================================================
  // COUPONS, CHECKOUT, ORDERS & TRACKING
  // ============================================================
  app.post('/api/coupons/validate', async (req, res) => {
    const { code, subtotal } = req.body as { code?: string; subtotal?: number };
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) {
      res.status(400).json({ error: 'Enter a coupon code.' });
      return;
    }

    const health = await checkSupabaseHealth();
    let coupon = null;

    if (health.schemaReady) {
      const client = getAdminClient() || getPublicClient();
      if (client) {
        const { data } = await client
          .from('coupons')
          .select('*')
          .ilike('code', clean)
          .eq('is_active', true)
          .maybeSingle();
        coupon = data;
      }
    } else {
      const db = readDB();
      coupon = db.coupons.find((c) => c.code.toUpperCase() === clean && c.is_active) || null;
    }

    if (!coupon) {
      res.status(404).json({ error: 'Invalid or inactive coupon code.' });
      return;
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (Number(subtotal || 0) < Number(coupon.min_order_amount)) {
      res.status(400).json({
        error: `Minimum order of ₹${coupon.min_order_amount} required for ${coupon.code}.`,
      });
      return;
    }
    res.json(coupon);
  });

  app.post('/api/orders', async (req: AuthedRequest, res) => {
    try {
      const {
        customer_name,
        mobile_number,
        email,
        delivery_address,
        city,
        state,
        pin_code,
        delivery_date,
        delivery_slot,
        order_notes,
        payment_method,
        coupon_code,
        upi_reference,
        items,
      } = req.body;

      if (
        !customer_name?.trim() ||
        !mobile_number?.trim() ||
        !email?.trim() ||
        !delivery_address?.trim() ||
        !city?.trim() ||
        !state?.trim() ||
        !pin_code?.trim() ||
        !delivery_date ||
        !delivery_slot
      ) {
        res.status(400).json({ error: 'All delivery fields are required.' });
        return;
      }

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Your cart is empty.' });
        return;
      }

      const health = await checkSupabaseHealth();
      const rpKeyId = process.env.RAZORPAY_KEY_ID || '';
      const rpKeySecret = process.env.RAZORPAY_KEY_SECRET || '';

      if (health.schemaReady) {
        const supaClient =
          (req.auth?.accessToken ? getUserClient(req.auth.accessToken) : null) ||
          getAdminClient() ||
          getPublicClient();

        if (!supaClient) {
          res.status(500).json({ error: 'Supabase client unavailable.' });
          return;
        }

        const { data: settingsRow } = await supaClient
          .from('store_settings')
          .select('*')
          .eq('id', 'default')
          .maybeSingle();

        if (
          payment_method === 'RAZORPAY' &&
          (!rpKeyId || !rpKeySecret || !settingsRow?.payment_gateway_enabled)
        ) {
          res.status(400).json({
            error:
              'Online payment gateway is not configured with valid credentials. Please use Cash on Delivery or UPI.',
          });
          return;
        }

        let razorpayOrderId: string | null = null;

        if (payment_method === 'RAZORPAY') {
          const prodIds = items.map((i: { product_id: string }) => i.product_id);
          const { data: prodRows } = await supaClient
            .from('products')
            .select('*')
            .in('id', prodIds)
            .eq('is_active', true);

          const pMap = new Map((prodRows || []).map((p) => [p.id, p]));
          let subtotal = 0;
          for (const rawItem of items) {
            const prod = pMap.get(rawItem.product_id);
            if (!prod) {
              res.status(400).json({ error: 'One or more cakes in your cart are unavailable.' });
              return;
            }
            const qty = Math.max(1, Math.min(50, Number(rawItem.quantity || 1)));
            const weight = String(rawItem.weight || '0.5 KG');
            const effectiveBase = Number(prod.discount_price ?? prod.base_price);
            subtotal += calculateWeightPrice(effectiveBase, weight) * qty;
          }

          let discountAmount = 0;
          if (coupon_code) {
            const { data: coupon } = await supaClient
              .from('coupons')
              .select('*')
              .ilike('code', String(coupon_code).trim().toUpperCase())
              .eq('is_active', true)
              .maybeSingle();
            if (coupon && subtotal >= Number(coupon.min_order_amount)) {
              const validExpiry = !coupon.expires_at || new Date(coupon.expires_at) > new Date();
              if (validExpiry) {
                if (coupon.discount_type === 'percentage') {
                  discountAmount = Math.round((subtotal * Number(coupon.discount_value)) / 100);
                  if (coupon.max_discount) {
                    discountAmount = Math.min(discountAmount, Number(coupon.max_discount));
                  }
                } else {
                  discountAmount = Math.min(subtotal, Number(coupon.discount_value));
                }
              }
            }
          }

          const threshold = Number(settingsRow?.free_delivery_threshold ?? 999);
          const deliv = subtotal >= threshold ? 0 : Number(settingsRow?.delivery_charge ?? 79);
          const totalAmount = Math.max(0, subtotal - discountAmount + deliv);
          const receiptNo = `LJC-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

          const auth = Buffer.from(`${rpKeyId}:${rpKeySecret}`).toString('base64');
          const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: Math.round(totalAmount * 100),
              currency: 'INR',
              receipt: receiptNo,
            }),
          });
          const rpJson = (await rpRes.json()) as { id?: string; error?: { description?: string } };
          if (!rpRes.ok || !rpJson.id) {
            res.status(502).json({
              error: rpJson?.error?.description || 'Failed to initiate payment gateway order.',
            });
            return;
          }
          razorpayOrderId = rpJson.id;
        }

        const { data: createdOrder, error: rpcError } = await supaClient.rpc('place_order', {
          p_payload: {
            customer_name: customer_name.trim(),
            mobile_number: mobile_number.trim(),
            email: email.trim(),
            delivery_address: delivery_address.trim(),
            city: city.trim(),
            state: state.trim(),
            pin_code: pin_code.trim(),
            delivery_date,
            delivery_slot,
            order_notes: String(order_notes || '').trim(),
            payment_method: payment_method || 'COD',
            coupon_code: coupon_code || null,
            upi_reference: upi_reference ? String(upi_reference).trim() : null,
            razorpay_order_id: razorpayOrderId,
            items,
          },
        });

        if (rpcError || !createdOrder) {
          res.status(400).json({ error: rpcError?.message || 'Could not place order.' });
          return;
        }

        res.json({ order: createdOrder, razorpay_order_id: razorpayOrderId });
        return;
      }

      // Fallback when Supabase schema has not been applied yet
      const db = readDB();
      if (
        payment_method === 'RAZORPAY' &&
        (!rpKeyId || !rpKeySecret || !db.store_settings.payment_gateway_enabled)
      ) {
        res.status(400).json({
          error:
            'Online payment gateway is not configured with valid credentials. Please use Cash on Delivery or UPI.',
        });
        return;
      }

      const productMap = new Map(db.products.map((p) => [p.id, p]));
      let subtotal = 0;
      const verifiedItems: OrderItem[] = [];

      for (const rawItem of items) {
        const prod = productMap.get(rawItem.product_id);
        if (!prod || !prod.is_active) {
          res.status(400).json({ error: 'One or more cakes in your cart are unavailable.' });
          return;
        }
        const qty = Math.max(1, Math.min(50, Number(rawItem.quantity || 1)));
        const weight = String(rawItem.weight || '0.5 KG');
        const effectiveBase = Number(prod.discount_price ?? prod.base_price);
        const unitPrice = calculateWeightPrice(effectiveBase, weight);
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          id: `oi-${crypto.randomUUID()}`,
          product_id: prod.id,
          product_name: prod.name,
          product_image: prod.images[0] || '',
          weight,
          flavor: String(rawItem.flavor || prod.available_flavors[0] || 'Classic'),
          egg_preference: String(rawItem.egg_preference || 'Eggless'),
          cake_message: String(rawItem.cake_message || '').slice(0, 60),
          delivery_date: String(rawItem.delivery_date || delivery_date),
          quantity: qty,
          unit_price: unitPrice,
          line_total: lineTotal,
        });
      }

      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (coupon_code) {
        const cleanCode = String(coupon_code).trim().toUpperCase();
        const coupon = db.coupons.find((c) => c.code.toUpperCase() === cleanCode && c.is_active);
        if (coupon && subtotal >= Number(coupon.min_order_amount)) {
          const validExpiry = !coupon.expires_at || new Date(coupon.expires_at) > new Date();
          if (validExpiry) {
            appliedCoupon = coupon.code;
            if (coupon.discount_type === 'percentage') {
              discountAmount = Math.round((subtotal * Number(coupon.discount_value)) / 100);
              if (coupon.max_discount) {
                discountAmount = Math.min(discountAmount, Number(coupon.max_discount));
              }
            } else {
              discountAmount = Math.min(subtotal, Number(coupon.discount_value));
            }
          }
        }
      }

      const deliveryCharge =
        subtotal >= Number(db.store_settings.free_delivery_threshold)
          ? 0
          : Number(db.store_settings.delivery_charge);
      const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);

      const orderNumber = `LJC-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
      let razorpayOrderId: string | null = null;

      if (payment_method === 'RAZORPAY') {
        const auth = Buffer.from(`${rpKeyId}:${rpKeySecret}`).toString('base64');
        const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: Math.round(totalAmount * 100),
            currency: 'INR',
            receipt: orderNumber,
          }),
        });
        const rpJson = (await rpRes.json()) as { id?: string; error?: { description?: string } };
        if (!rpRes.ok || !rpJson.id) {
          res.status(502).json({
            error: rpJson?.error?.description || 'Failed to initiate payment gateway order.',
          });
          return;
        }
        razorpayOrderId = rpJson.id;
      }

      const now = new Date().toISOString();
      const newOrder: Order = {
        id: `ord-${crypto.randomUUID()}`,
        order_number: orderNumber,
        user_id: req.auth?.uid || null,
        customer_name: customer_name.trim(),
        mobile_number: mobile_number.trim(),
        email: email.trim(),
        delivery_address: delivery_address.trim(),
        city: city.trim(),
        state: state.trim(),
        pin_code: pin_code.trim(),
        delivery_date,
        delivery_slot,
        order_notes: String(order_notes || '').trim(),
        subtotal,
        delivery_charge: deliveryCharge,
        discount_amount: discountAmount,
        coupon_code: appliedCoupon,
        total_amount: totalAmount,
        payment_method: payment_method || 'COD',
        payment_status: payment_method === 'UPI' ? 'awaiting_verification' : 'pending',
        order_status: 'Order Placed',
        upi_reference: upi_reference ? String(upi_reference).trim() : null,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: null,
        items: verifiedItems,
        created_at: now,
        updated_at: now,
      };

      db.orders.unshift(newOrder);
      writeDB(db);

      res.json({ order: newOrder, razorpay_order_id: razorpayOrderId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Order creation failed.' });
    }
  });

  app.post('/api/orders/verify-razorpay', async (req, res) => {
    const rpKeySecret = process.env.RAZORPAY_KEY_SECRET || '';
    if (!rpKeySecret) {
      res.status(500).json({ error: 'Razorpay secret is not configured.' });
      return;
    }

    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const expected = crypto
      .createHmac('sha256', rpKeySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expected !== razorpay_signature) {
      res.status(400).json({ error: 'Invalid payment signature.' });
      return;
    }

    const admin = getAdminClient();
    const health = await checkSupabaseHealth();
    if (health.schemaReady && admin) {
      const { data: updated, error } = await admin
        .from('orders')
        .update({
          payment_status: 'paid',
          order_status: 'Confirmed',
          razorpay_payment_id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order_id)
        .select('*')
        .maybeSingle();

      if (error || !updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ verified: true, order: updated });
      return;
    }

    const db = readDB();
    const order = db.orders.find((o) => o.id === order_id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    order.payment_status = 'paid';
    order.order_status = 'Confirmed';
    order.razorpay_payment_id = razorpay_payment_id;
    order.updated_at = new Date().toISOString();
    writeDB(db);

    res.json({ verified: true, order });
  });

  app.post('/api/orders/track', async (req, res) => {
    const { order_number, mobile_number } = req.body as {
      order_number?: string;
      mobile_number?: string;
    };
    if (!order_number?.trim() || !mobile_number?.trim()) {
      res.status(400).json({ error: 'Order ID and Mobile Number are required.' });
      return;
    }

    const cleanOrder = order_number.trim().toUpperCase();
    const cleanPhone = mobile_number.replace(/\D/g, '').slice(-10);

    const health = await checkSupabaseHealth();
    if (health.schemaReady) {
      const client = getAdminClient() || getPublicClient();
      if (client) {
        const { data, error } = await client.rpc('track_order', {
          p_order_number: cleanOrder,
          p_mobile_last10: cleanPhone,
        });
        if (!error && data) {
          res.json(data);
          return;
        }
        if (!error && !data) {
          res.status(404).json({ error: 'No matching order found. Please verify Order ID and Mobile Number.' });
          return;
        }
      }
    }

    const db = readDB();
    const found = db.orders.find(
      (o) =>
        o.order_number.toUpperCase() === cleanOrder &&
        o.mobile_number.replace(/\D/g, '').slice(-10) === cleanPhone
    );

    if (!found) {
      res.status(404).json({ error: 'No matching order found. Please verify Order ID and Mobile Number.' });
      return;
    }

    res.json({
      order_number: found.order_number,
      customer_name: found.customer_name,
      delivery_date: found.delivery_date,
      delivery_slot: found.delivery_slot,
      city: found.city,
      state: found.state,
      total_amount: found.total_amount,
      payment_method: found.payment_method,
      payment_status: found.payment_status,
      order_status: found.order_status,
      items: found.items,
      created_at: found.created_at,
      updated_at: found.updated_at,
    });
  });

  // ============================================================
  // CUSTOM CAKE REQUESTS, REVIEWS & CONTACT INQUIRIES
  // ============================================================
  app.post('/api/custom-cakes', async (req: AuthedRequest, res) => {
    const {
      customer_name,
      mobile_number,
      email,
      cake_shape,
      flavor,
      weight,
      frosting_color,
      cake_message,
      reference_image_url,
      delivery_date,
      special_instructions,
    } = req.body;

    if (!customer_name?.trim() || !mobile_number?.trim() || !email?.trim() || !delivery_date) {
      res.status(400).json({ error: 'Customer contact details and delivery date are required.' });
      return;
    }

    const request = {
      id: `ccr-${crypto.randomUUID()}`,
      user_id: req.auth?.accessToken ? req.auth.uid : null,
      customer_name: String(customer_name).trim(),
      mobile_number: String(mobile_number).trim(),
      email: String(email).trim(),
      cake_shape: String(cake_shape || 'Round'),
      flavor: String(flavor || 'Belgian Chocolate Truffle'),
      weight: String(weight || '1 KG'),
      frosting_color: String(frosting_color || 'Pastel Pink'),
      cake_message: String(cake_message || '').trim(),
      reference_image_url: reference_image_url ? String(reference_image_url) : null,
      delivery_date: String(delivery_date),
      special_instructions: String(special_instructions || '').trim(),
      status: 'New' as const,
      created_at: new Date().toISOString(),
    };

    const health = await checkSupabaseHealth();
    if (health.schemaReady) {
      const client =
        (req.auth?.accessToken ? getUserClient(req.auth.accessToken) : null) ||
        getAdminClient() ||
        getPublicClient();
      if (client) {
        const { error } = await client.from('custom_cake_requests').insert(request);
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json(request);
        return;
      }
    }

    const db = readDB();
    db.custom_cake_requests.unshift(request);
    writeDB(db);
    res.json(request);
  });

  app.post('/api/reviews', requireUser, async (req: AuthedRequest, res) => {
    const { product_id, rating, comment } = req.body as {
      product_id?: string;
      rating?: number;
      comment?: string;
    };
    if (!product_id || !comment?.trim()) {
      res.status(400).json({ error: 'Product ID and review comment are required.' });
      return;
    }

    const health = await checkSupabaseHealth();
    if (health.schemaReady && req.auth?.accessToken) {
      const userClient = getUserClient(req.auth.accessToken);
      if (userClient) {
        const { data: prod } = await userClient
          .from('products')
          .select('id')
          .eq('id', product_id)
          .maybeSingle();
        if (!prod) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }
        const { data: prof } = await userClient
          .from('profiles')
          .select('full_name')
          .eq('id', req.auth.uid)
          .maybeSingle();

        const newReview = {
          id: `rev-${crypto.randomUUID()}`,
          product_id,
          user_id: req.auth.uid,
          customer_name: prof?.full_name || req.auth.email.split('@')[0],
          rating: Math.max(1, Math.min(5, Math.round(Number(rating || 5)))),
          comment: comment.trim().slice(0, 600),
          is_approved: false,
          created_at: new Date().toISOString(),
        };

        const { error } = await userClient.from('reviews').insert(newReview);
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json(newReview);
        return;
      }
    }

    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.uid);
    const prod = db.products.find((p) => p.id === product_id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const newReview = {
      id: `rev-${crypto.randomUUID()}`,
      product_id,
      user_id: req.auth!.uid,
      customer_name: user?.full_name || req.auth!.email.split('@')[0],
      rating: Math.max(1, Math.min(5, Math.round(Number(rating || 5)))),
      comment: comment.trim().slice(0, 600),
      is_approved: false,
      created_at: new Date().toISOString(),
    };

    db.reviews.unshift(newReview);
    writeDB(db);
    res.json(newReview);
  });

  app.post('/api/contact', async (req, res) => {
    const { name, email, phone, subject, message } = req.body;
    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      res.status(400).json({ error: 'Please complete all required contact fields.' });
      return;
    }

    const entry = {
      id: `inq-${crypto.randomUUID()}`,
      name: String(name).trim(),
      email: String(email).trim(),
      phone: String(phone || '').trim(),
      subject: String(subject).trim(),
      message: String(message).trim(),
      created_at: new Date().toISOString(),
    };

    const health = await checkSupabaseHealth();
    if (health.schemaReady) {
      const client = getAdminClient() || getPublicClient();
      if (client) {
        const { error } = await client.from('contact_inquiries').insert(entry);
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.json({ ok: true, id: entry.id });
        return;
      }
    }

    const db = readDB();
    db.contact_inquiries.unshift(entry);
    writeDB(db);
    res.json({ ok: true, id: entry.id });
  });

  // ============================================================
  // ADMIN AUTH & DASHBOARD APIS
  // ============================================================
  app.get('/api/admin/status', async (req: AuthedRequest, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();
    let hasClaimedPasscode = false;

    if (health.schemaReady && admin) {
      const { data: cfg } = await admin
        .from('admin_config')
        .select('admin_passcode_hash')
        .eq('id', 'default')
        .maybeSingle();
      hasClaimedPasscode = Boolean(cfg?.admin_passcode_hash);
    } else {
      const db = readDB();
      hasClaimedPasscode = Boolean(db.admin_passcode_hash);
    }

    res.json({
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE),
      hasClaimedPasscode,
      isAdmin: req.auth?.role === 'admin',
      supabase: health,
    });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (process.env.ADMIN_PASSCODE) {
      res.status(400).json({ error: 'Admin passcode is configured via environment secret.' });
      return;
    }
    if (!passcode || passcode.length < 6) {
      res.status(400).json({ error: 'Choose an admin passcode of at least 6 characters.' });
      return;
    }

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data: cfg } = await admin
        .from('admin_config')
        .select('admin_passcode_hash')
        .eq('id', 'default')
        .maybeSingle();

      if (cfg?.admin_passcode_hash) {
        res.status(409).json({ error: 'Admin passcode has already been claimed.' });
        return;
      }

      const { error } = await admin
        .from('admin_config')
        .upsert({ id: 'default', admin_passcode_hash: hashSecret(passcode) }, { onConflict: 'id' });

      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }

      const token = signToken({ uid: 'admin-root', role: 'admin', email: 'admin@lelojicake.local' });
      res.json({ token });
      return;
    }

    const db = readDB();
    if (db.admin_passcode_hash) {
      res.status(409).json({ error: 'Admin passcode has already been claimed.' });
      return;
    }
    db.admin_passcode_hash = hashSecret(passcode);
    writeDB(db);
    const token = signToken({ uid: 'admin-root', role: 'admin', email: 'admin@lelojicake.local' });
    res.json({ token });
  });

  app.post('/api/admin/login', async (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const envPass = process.env.ADMIN_PASSCODE;

    if (envPass) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPass);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const token = signToken({ uid: 'admin-root', role: 'admin', email: 'admin@lelojicake.local' });
      res.json({ token });
      return;
    }

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data: cfg } = await admin
        .from('admin_config')
        .select('admin_passcode_hash')
        .eq('id', 'default')
        .maybeSingle();

      if (!cfg?.admin_passcode_hash) {
        res.status(400).json({ error: 'Admin passcode not set yet. Complete first-run setup.' });
        return;
      }
      if (!verifySecret(passcode, cfg.admin_passcode_hash)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const token = signToken({ uid: 'admin-root', role: 'admin', email: 'admin@lelojicake.local' });
      res.json({ token });
      return;
    }

    const db = readDB();
    if (db.admin_passcode_hash) {
      if (!verifySecret(passcode, db.admin_passcode_hash)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else {
      res.status(400).json({ error: 'Admin passcode not set yet. Complete first-run setup.' });
      return;
    }

    const token = signToken({ uid: 'admin-root', role: 'admin', email: 'admin@lelojicake.local' });
    res.json({ token });
  });

  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const [ordersRes, prodsRes, catsRes, profsRes, coupsRes, bansRes, revsRes, custReqsRes, inqRes, setRes] =
        await Promise.all([
          admin.from('orders').select('*').order('created_at', { ascending: false }),
          admin.from('products').select('*').order('created_at', { ascending: false }),
          admin.from('categories').select('*').order('display_order'),
          admin.from('profiles').select('*').order('created_at', { ascending: false }),
          admin.from('coupons').select('*'),
          admin.from('banners').select('*').order('display_order'),
          admin.from('reviews').select('*').order('created_at', { ascending: false }),
          admin.from('custom_cake_requests').select('*').order('created_at', { ascending: false }),
          admin.from('contact_inquiries').select('*').order('created_at', { ascending: false }),
          admin.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
        ]);

      const orders = (ordersRes.data || []) as Order[];
      const products = (prodsRes.data || []) as Product[];
      const categories = catsRes.data || [];
      const customers = (profsRes.data || []) as UserProfile[];

      const totalRevenue = orders
        .filter((o) => o.order_status !== 'Cancelled')
        .reduce((acc, o) => acc + Number(o.total_amount), 0);

      const prodMap = new Map(products.map((p) => [p.id, p]));
      const catMap = new Map(categories.map((c) => [c.id, c]));
      const fallbackSettings = readDB().store_settings;
      const storeSettings = setRes.data || fallbackSettings;

      res.json({
        kpis: {
          totalOrders: orders.length,
          totalRevenue,
          totalCustomers: customers.length,
          totalProducts: products.length,
        },
        orders,
        products: products.map((p) => ({
          ...p,
          base_price: Number(p.base_price),
          discount_price: p.discount_price !== null ? Number(p.discount_price) : null,
          category_name: catMap.get(p.category_id)?.name || 'Uncategorized',
        })),
        categories,
        customers,
        coupons: coupsRes.data || [],
        banners: bansRes.data || [],
        reviews: (revsRes.data || []).map((r) => ({
          ...r,
          product_name: prodMap.get(r.product_id)?.name || 'Cake',
        })),
        customRequests: custReqsRes.data || [],
        inquiries: inqRes.data || [],
        settings: {
          ...storeSettings,
          free_delivery_threshold: Number(storeSettings.free_delivery_threshold ?? 999),
          delivery_charge: Number(storeSettings.delivery_charge ?? 79),
          gateway_configured: Boolean(
            process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
          ),
        },
        supabase: health,
      });
      return;
    }

    const db = readDB();
    const totalRevenue = db.orders
      .filter((o) => o.order_status !== 'Cancelled')
      .reduce((acc, o) => acc + o.total_amount, 0);

    const prodMap = new Map(db.products.map((p) => [p.id, p]));
    const catMap = new Map(db.categories.map((c) => [c.id, c]));

    res.json({
      kpis: {
        totalOrders: db.orders.length,
        totalRevenue,
        totalCustomers: db.users.length,
        totalProducts: db.products.length,
      },
      orders: db.orders,
      products: db.products.map((p) => ({
        ...p,
        category_name: catMap.get(p.category_id)?.name || 'Uncategorized',
      })),
      categories: db.categories.sort((a, b) => a.display_order - b.display_order),
      customers: db.users.map(({ password_hash: _ph, ...u }) => u),
      coupons: db.coupons,
      banners: db.banners.sort((a, b) => a.display_order - b.display_order),
      reviews: db.reviews.map((r) => ({
        ...r,
        product_name: prodMap.get(r.product_id)?.name || 'Cake',
      })),
      customRequests: db.custom_cake_requests,
      inquiries: db.contact_inquiries,
      settings: {
        ...db.store_settings,
        gateway_configured: Boolean(
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
        ),
      },
      supabase: health,
    });
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    const p = req.body;
    if (!p.name?.trim() || Number(p.base_price) <= 0) {
      res.status(400).json({ error: 'Product name and valid price are required.' });
      return;
    }

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const baseSlug = slugify(p.name);
      const { data: existingSlug } = await admin
        .from('products')
        .select('id')
        .eq('slug', baseSlug)
        .maybeSingle();
      const uniqueSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

      const newProduct: Product = {
        id: `prod-${crypto.randomUUID()}`,
        category_id: p.category_id || 'cat-birthday',
        name: p.name.trim(),
        slug: uniqueSlug,
        short_description: String(p.short_description || '').trim(),
        description: String(p.description || '').trim(),
        base_price: Number(p.base_price),
        discount_price: p.discount_price ? Number(p.discount_price) : null,
        images:
          Array.isArray(p.images) && p.images.length
            ? p.images
            : ['/src/assets/images/cake_birthday_pastel_1796890469638.jpg'],
        available_weights: Array.isArray(p.available_weights)
          ? p.available_weights
          : ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
        available_flavors: Array.isArray(p.available_flavors)
          ? p.available_flavors
          : ['Signature Classic'],
        eggless_available: p.eggless_available ?? true,
        with_egg_available: p.with_egg_available ?? true,
        is_best_seller: Boolean(p.is_best_seller),
        is_new_arrival: Boolean(p.is_new_arrival),
        popularity_score: Number(p.popularity_score || 80),
        rating_avg: 0,
        review_count: 0,
        is_active: p.is_active ?? true,
        created_at: new Date().toISOString(),
      };

      const { data, error } = await admin.from('products').insert(newProduct).select('*').single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error:
          'Add SUPABASE_SERVICE_ROLE_KEY in Secrets (and run supabase/schema.sql) to save Admin changes directly in Supabase.',
      });
      return;
    }

    const db = readDB();
    const baseSlug = slugify(p.name);
    const uniqueSlug = db.products.some((x) => x.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const newProduct: Product = {
      id: `prod-${crypto.randomUUID()}`,
      category_id: p.category_id || db.categories[0]?.id || '',
      name: p.name.trim(),
      slug: uniqueSlug,
      short_description: String(p.short_description || '').trim(),
      description: String(p.description || '').trim(),
      base_price: Number(p.base_price),
      discount_price: p.discount_price ? Number(p.discount_price) : null,
      images:
        Array.isArray(p.images) && p.images.length
          ? p.images
          : ['/src/assets/images/cake_birthday_pastel_1796890469638.jpg'],
      available_weights: Array.isArray(p.available_weights)
        ? p.available_weights
        : ['0.5 KG', '1 KG', '1.5 KG', '2 KG'],
      available_flavors: Array.isArray(p.available_flavors)
        ? p.available_flavors
        : ['Signature Classic'],
      eggless_available: p.eggless_available ?? true,
      with_egg_available: p.with_egg_available ?? true,
      is_best_seller: Boolean(p.is_best_seller),
      is_new_arrival: Boolean(p.is_new_arrival),
      popularity_score: Number(p.popularity_score || 80),
      rating_avg: 0,
      review_count: 0,
      is_active: p.is_active ?? true,
      created_at: new Date().toISOString(),
    };

    db.products.unshift(newProduct);
    writeDB(db);
    res.json(newProduct);
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const updates: Record<string, unknown> = { ...req.body };
      delete updates.id;
      delete updates.category_name;
      delete updates.category_slug;
      if (updates.base_price !== undefined) updates.base_price = Number(updates.base_price);
      if (updates.discount_price !== undefined) {
        updates.discount_price =
          updates.discount_price === '' || updates.discount_price === null
            ? null
            : Number(updates.discount_price);
      }

      const { data, error } = await admin
        .from('products')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error || !data) {
        res.status(404).json({ error: error?.message || 'Product not found.' });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to update products in Supabase.',
      });
      return;
    }

    const db = readDB();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    db.products[idx] = {
      ...db.products[idx],
      ...req.body,
      id: db.products[idx].id,
      base_price: Number(req.body.base_price ?? db.products[idx].base_price),
      discount_price:
        req.body.discount_price === '' || req.body.discount_price === null
          ? null
          : Number(req.body.discount_price),
    };
    writeDB(db);
    res.json(db.products[idx]);
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      await admin.from('products').delete().eq('id', req.params.id);
      res.json({ ok: true });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to delete products in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    const { name, description, image_url } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { count } = await admin.from('categories').select('id', { count: 'exact', head: true });
      const newCat = {
        id: `cat-${crypto.randomUUID()}`,
        name: name.trim(),
        slug: slugify(name),
        description: String(description || '').trim(),
        image_url: String(image_url || '/src/assets/images/cake_birthday_pastel_1796890469638.jpg'),
        display_order: (count || 0) + 1,
        is_active: true,
      };
      const { data, error } = await admin.from('categories').insert(newCat).select('*').single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to manage categories in Supabase.',
      });
      return;
    }

    const db = readDB();
    const newCat = {
      id: `cat-${crypto.randomUUID()}`,
      name: name.trim(),
      slug: slugify(name),
      description: String(description || '').trim(),
      image_url: String(image_url || '/src/assets/images/cake_birthday_pastel_1796890469638.jpg'),
      display_order: db.categories.length + 1,
      is_active: true,
    };
    db.categories.push(newCat);
    writeDB(db);
    res.json(newCat);
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      await admin.from('categories').delete().eq('id', req.params.id);
      res.json({ ok: true });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to delete categories in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    const { order_status, payment_status } = req.body as {
      order_status?: OrderStatus;
      payment_status?: Order['payment_status'];
    };

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (order_status) updates.order_status = order_status;
      if (payment_status) updates.payment_status = payment_status;

      const { data, error } = await admin
        .from('orders')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error || !data) {
        res.status(404).json({ error: error?.message || 'Order not found.' });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to update orders in Supabase.',
      });
      return;
    }

    const db = readDB();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order_status) order.order_status = order_status;
    if (payment_status) order.payment_status = payment_status;
    order.updated_at = new Date().toISOString();
    writeDB(db);
    res.json(order);
  });

  app.put('/api/admin/custom-cakes/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data, error } = await admin
        .from('custom_cake_requests')
        .update({ status: req.body.status })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();
      if (error || !data) {
        res.status(404).json({ error: error?.message || 'Custom request not found.' });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to update custom cake requests in Supabase.',
      });
      return;
    }

    const db = readDB();
    const item = db.custom_cake_requests.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Custom request not found.' });
      return;
    }
    if (req.body.status) item.status = req.body.status;
    writeDB(db);
    res.json(item);
  });

  app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
    const { code, description, discount_type, discount_value, min_order_amount, max_discount } =
      req.body;
    if (!code?.trim() || Number(discount_value) <= 0) {
      res.status(400).json({ error: 'Coupon code and valid discount value are required.' });
      return;
    }

    const coupon = {
      id: `coup-${crypto.randomUUID()}`,
      code: String(code).trim().toUpperCase(),
      description: String(description || '').trim(),
      discount_type: discount_type === 'flat' ? ('flat' as const) : ('percentage' as const),
      discount_value: Number(discount_value),
      min_order_amount: Number(min_order_amount || 0),
      max_discount: max_discount ? Number(max_discount) : null,
      expires_at: null,
      is_active: true,
    };

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data, error } = await admin.from('coupons').insert(coupon).select('*').single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to create coupons in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.coupons.unshift(coupon);
    writeDB(db);
    res.json(coupon);
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      await admin.from('coupons').delete().eq('id', req.params.id);
      res.json({ ok: true });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to delete coupons in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/banners', requireAdmin, async (req, res) => {
    const { title, subtitle, badge_text, cta_text, cta_link, image_url } = req.body;
    if (!title?.trim()) {
      res.status(400).json({ error: 'Banner title is required.' });
      return;
    }

    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { count } = await admin.from('banners').select('id', { count: 'exact', head: true });
      const banner = {
        id: `ban-${crypto.randomUUID()}`,
        title: String(title).trim(),
        subtitle: String(subtitle || '').trim(),
        badge_text: String(badge_text || '').trim(),
        cta_text: String(cta_text || 'Shop Now').trim(),
        cta_link: String(cta_link || '/shop').trim(),
        image_url: String(
          image_url || '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg'
        ),
        is_active: true,
        display_order: (count || 0) + 1,
      };
      const { data, error } = await admin.from('banners').insert(banner).select('*').single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to create banners in Supabase.',
      });
      return;
    }

    const db = readDB();
    const banner = {
      id: `ban-${crypto.randomUUID()}`,
      title: String(title).trim(),
      subtitle: String(subtitle || '').trim(),
      badge_text: String(badge_text || '').trim(),
      cta_text: String(cta_text || 'Shop Now').trim(),
      cta_link: String(cta_link || '/shop').trim(),
      image_url: String(image_url || '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg'),
      is_active: true,
      display_order: db.banners.length + 1,
    };
    db.banners.push(banner);
    writeDB(db);
    res.json(banner);
  });

  app.delete('/api/admin/banners/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      await admin.from('banners').delete().eq('id', req.params.id);
      res.json({ ok: true });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to delete banners in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.banners = db.banners.filter((b) => b.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data: rev, error } = await admin
        .from('reviews')
        .update({ is_approved: Boolean(req.body.is_approved) })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error || !rev) {
        res.status(404).json({ error: error?.message || 'Review not found.' });
        return;
      }

      const { data: approvedForProd } = await admin
        .from('reviews')
        .select('rating')
        .eq('product_id', rev.product_id)
        .eq('is_approved', true);

      const list = approvedForProd || [];
      const ratingAvg =
        list.length > 0
          ? Number((list.reduce((s, r) => s + Number(r.rating), 0) / list.length).toFixed(2))
          : 0;
      await admin
        .from('products')
        .update({ review_count: list.length, rating_avg: ratingAvg })
        .eq('id', rev.product_id);

      res.json(rev);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to moderate reviews in Supabase.',
      });
      return;
    }

    const db = readDB();
    const rev = db.reviews.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    rev.is_approved = Boolean(req.body.is_approved);

    const approvedForProd = db.reviews.filter(
      (r) => r.product_id === rev.product_id && r.is_approved
    );
    const prod = db.products.find((p) => p.id === rev.product_id);
    if (prod) {
      prod.review_count = approvedForProd.length;
      prod.rating_avg =
        approvedForProd.length > 0
          ? Number(
              (
                approvedForProd.reduce((sum, r) => sum + r.rating, 0) /
                approvedForProd.length
              ).toFixed(2)
            )
          : 0;
    }

    writeDB(db);
    res.json(rev);
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const { data: rev } = await admin
        .from('reviews')
        .select('product_id')
        .eq('id', req.params.id)
        .maybeSingle();

      await admin.from('reviews').delete().eq('id', req.params.id);

      if (rev?.product_id) {
        const { data: approvedForProd } = await admin
          .from('reviews')
          .select('rating')
          .eq('product_id', rev.product_id)
          .eq('is_approved', true);
        const list = approvedForProd || [];
        const ratingAvg =
          list.length > 0
            ? Number((list.reduce((s, r) => s + Number(r.rating), 0) / list.length).toFixed(2))
            : 0;
        await admin
          .from('products')
          .update({ review_count: list.length, rating_avg: ratingAvg })
          .eq('id', rev.product_id);
      }
      res.json({ ok: true });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to delete reviews in Supabase.',
      });
      return;
    }

    const db = readDB();
    const rev = db.reviews.find((r) => r.id === req.params.id);
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    if (rev) {
      const approvedForProd = db.reviews.filter(
        (r) => r.product_id === rev.product_id && r.is_approved
      );
      const prod = db.products.find((p) => p.id === rev.product_id);
      if (prod) {
        prod.review_count = approvedForProd.length;
        prod.rating_avg =
          approvedForProd.length > 0
            ? Number(
                (
                  approvedForProd.reduce((sum, r) => sum + r.rating, 0) /
                  approvedForProd.length
                ).toFixed(2)
              )
            : 0;
      }
    }
    writeDB(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    const health = await checkSupabaseHealth();
    const admin = getAdminClient();

    if (health.schemaReady && admin) {
      const payload = {
        id: 'default',
        store_name: String(req.body.store_name || 'LELO JI CAKE'),
        tagline: String(req.body.tagline || 'Har Celebration Mein Mithaas!'),
        announcement_text: String(req.body.announcement_text || ''),
        whatsapp_number: String(req.body.whatsapp_number || ''),
        support_phone: String(req.body.support_phone || ''),
        support_email: String(req.body.support_email || ''),
        store_address: String(req.body.store_address || ''),
        upi_id: String(req.body.upi_id || ''),
        instagram_handle: String(req.body.instagram_handle || ''),
        free_delivery_threshold: Number(req.body.free_delivery_threshold ?? 999),
        delivery_charge: Number(req.body.delivery_charge ?? 79),
        payment_gateway_enabled: Boolean(req.body.payment_gateway_enabled),
      };
      const { data, error } = await admin
        .from('store_settings')
        .upsert(payload, { onConflict: 'id' })
        .select('*')
        .single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error: 'Add SUPABASE_SERVICE_ROLE_KEY in Secrets to update store settings in Supabase.',
      });
      return;
    }

    const db = readDB();
    db.store_settings = {
      ...db.store_settings,
      ...req.body,
      free_delivery_threshold: Number(
        req.body.free_delivery_threshold ?? db.store_settings.free_delivery_threshold
      ),
      delivery_charge: Number(req.body.delivery_charge ?? db.store_settings.delivery_charge),
    };
    writeDB(db);
    res.json(db.store_settings);
  });

  return app;
}
