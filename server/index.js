/* شوفني API — Node.js + PostgreSQL
   تشغيل: DATABASE_URL=postgres://... npm run api
   ملاحظة: نقاط الكتابة تتطلب مصادقة قبل الإطلاق العام؛
   هذا الهيكل للقراءة العامة والتطوير، ولا يُنشر كما هو دون Auth وRate Limit. */
import http from "node:http";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const PORT = Number(process.env.PORT || 3001);
const CORS = process.env.CORS_ORIGIN || "https://mohammadzaza93.github.io";

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": CORS,
    "Access-Control-Allow-Methods": "GET,OPTIONS",
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === "OPTIONS") return send(res, 204, {});
  try {
    if (url.pathname === "/api/health") {
      await pool.query("SELECT 1");
      return send(res, 200, { ok: true, db: "postgresql", currency: "SYP" });
    }
    if (url.pathname === "/api/talents") {
      const track = url.searchParams.get("track");
      const { rows } = await pool.query(
        `SELECT id, track, title, city, skills, work_sample, portfolio_url,
                badges, rating_avg, tasks_done, is_demo
           FROM talent_profiles
          WHERE ($1::text IS NULL OR track::text = $1)
          ORDER BY created_at DESC LIMIT 100`,
        [track],
      );
      return send(res, 200, { talents: rows });
    }
    if (url.pathname === "/api/opportunities") {
      const track = url.searchParams.get("track");
      const minPay = Number(url.searchParams.get("min_pay_syp") || 0);
      const { rows } = await pool.query(
        `SELECT id, type, track, title, org_name, city, description,
                pay_amount_syp, currency, pay_period, is_demo
           FROM opportunities
          WHERE status = 'open'
            AND ($1::text IS NULL OR track::text = $1)
            AND pay_amount_syp >= $2
          ORDER BY created_at DESC LIMIT 100`,
        [track, Number.isFinite(minPay) ? minPay : 0],
      );
      return send(res, 200, { opportunities: rows });
    }
    if (url.pathname === "/api/mentors") {
      const { rows } = await pool.query(
        "SELECT id, name, track, title, bio, is_demo FROM mentors ORDER BY created_at",
      );
      return send(res, 200, { mentors: rows });
    }
    return send(res, 404, { error: "not_found" });
  } catch (error) {
    console.error(error);
    return send(res, 500, { error: "server_error" });
  }
});

server.listen(PORT, () => console.log(`shwfny api on :${PORT} (PostgreSQL, SYP)`));
