const {Pool} = require('pg');
const crypto = require('node:crypto');
const config = require('../config');
const pool = new Pool({connectionString:process.env.DATABASE_URL, max:3, connectionTimeoutMillis:7000});
pool.on('error', () => console.warn('Database connection closed'));
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = (res, status, error) => res.status(status).json({error});
const cookie = '__Host-ranch';
const pin = (process.env.ADMIN_PIN || '').trim();
const inventory = async db => {
  if (config.spotsFull || config.results.length === 126 || Date.now() >= Date.parse(config.assignAt)) return 0;
  return 126 - Number((await db.query('SELECT coalesce(sum(spots),0) AS used FROM reservations')).rows[0].used);
};

async function limited(key, max) {
  await pool.query('DELETE FROM limits WHERE expires <= now()');
  const result = await pool.query(`INSERT INTO limits VALUES ($1,1,now()+interval '15 minutes')
    ON CONFLICT (key) DO UPDATE SET hits=limits.hits+1 RETURNING hits`,[key]);
  return result.rows[0].hits > max;
}

async function reserve(body, res, ip) {
  const {id, spots} = body;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.replace(/[ +().-]/g,'').replace(/^1(?=\d{10}$)/,'') : '';
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      !name || name.length>100 || /[\x00-\x1f]/.test(name) || !/^\d{10}$/.test(phone) ||
      !Number.isInteger(spots) || spots<1 || spots>25)
    return fail(res,400,'Check your name, 10-digit phone number and spot count.');
  if (await limited('claim:'+ip,12)) return fail(res,429,'Please wait 15 minutes before trying again.');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('LOCK TABLE reservations IN SHARE ROW EXCLUSIVE MODE');
    const existing = await db.query('SELECT * FROM reservations WHERE id=$1 OR phone=$2',[id,phone]);
    const left = await inventory(db);
    if (existing.rowCount) {
      const row = existing.rows[0];
      await db.query('ROLLBACK');
      if (row.id===id && row.spots===spots && row.name===name && row.phone===phone) return res.json({left});
      return fail(res,409,'A request is already on file. Contact the organizer to make changes.');
    }
    if (left < spots) {
      await db.query('ROLLBACK');
      return res.status(409).json({left,error:left ? 'Only '+left+' left. Edit your tickets to continue.' : 'Entries are closed.'});
    }
    await db.query('INSERT INTO reservations (id,name,phone,spots) VALUES ($1,$2,$3,$4)',[id,name,phone,spots]);
    await db.query('COMMIT');
    return res.json({left:left-spots});
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally { db.release(); }
}

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  try {
    if (req.method==='GET') return res.json({left:await inventory(pool)});
    if (req.method!=='POST' || req.headers['content-type']?.split(';')[0]!=='application/json' ||
        (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host))
      return fail(res,403,'Request refused.');
    const body=req.body || {};
    const ip=hash((req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0]);
    if (body.action==='claim') return await reserve(body,res,ip);
    const token=(req.headers.cookie||'').match(/(?:^|; )__Host-ranch=([a-f0-9]{64})(?:;|$)/)?.[1];
    const setCookie=(value,age)=>res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age);
    if (body.action==='logout') {
      setCookie('',0);
      if(token) await pool.query('DELETE FROM sessions WHERE digest=$1',[hash(token+pin)]);
      return res.json({ok:true});
    }
    if (!/^\d{4}$/.test(pin)) return fail(res,503,'Admin access hasn’t been configured yet.');
    let expires = Date.now()+1800000;
    if (body.action==='login') {
      if (await limited('login:'+ip,5) || await limited('login',20))
        return fail(res,429,'Too many attempts. Try again in 15 minutes.');
      if (typeof body.pin!=='string' || !/^\d{4}$/.test(body.pin) ||
          !crypto.timingSafeEqual(Buffer.from(pin),Buffer.from(body.pin)))
        return fail(res,401,'Check your code and try again.');
      const key=crypto.randomBytes(32).toString('hex');
      await pool.query('DELETE FROM sessions WHERE expires<=now()');
      await pool.query("INSERT INTO sessions VALUES ($1,now()+interval '30 minutes')",[hash(key+pin)]);
      setCookie(key,1800);
    } else {
      if (body.action!=='list' || !token) return fail(res,401,'Sign in to view entries.');
      const session = await pool.query('SELECT expires FROM sessions WHERE digest=$1 AND expires>now()',[hash(token+pin)]);
      if (!session.rowCount) return fail(res,401,'Sign in to view entries.');
      expires = session.rows[0].expires.getTime();
    }
    const entries=await pool.query('SELECT name,phone,spots,created_at FROM reservations ORDER BY created_at DESC');
    return res.json({entries:entries.rows,expires});
  } catch {
    return fail(res,503,'Couldn’t reach the database. Please try again.');
  }
};
