import { TRACKS, OPP_TYPES } from "../data.js";
import { initials, avatarHue } from "../lib/utils.js";

export function TalentCard({ profile: p, favorite, onToggleFavorite, onShare, onDetail, onDelete }) {
  return (
    <article className={`card track-${p.track}`} data-card-id={`talent-${p.id}`}>
      <div className="card-head">
        <span className={`avatar avatar-h${avatarHue(p.name)}`} aria-hidden="true">
          {initials(p.name)}
        </span>
        <div>
          <h3>{p.name}</h3>
          <p className="subtitle">
            {p.title} · {p.city}
          </p>
        </div>
      </div>
      <div className="badges">
        {(p.badges || []).map((b) => (
          <span className="badge" key={b}>✓ {b}</span>
        ))}
        {p.demo ? (
          <span className="demo-badge">تجريبي</span>
        ) : (
          <span className="badge badge-soft">ملفك</span>
        )}
      </div>
      <div className="sample">
        <strong>نموذج عمل</strong>
        {p.sample}
        {p.link && (
          <a className="sample-link" href={p.link} target="_blank" rel="noopener noreferrer">
            عرض نموذج العمل ↗
          </a>
        )}
      </div>
      <div className="tags">
        {(p.skills || []).map((s) => (
          <span className="tag" key={s}>{s}</span>
        ))}
      </div>
      <div className="card-foot">
        <span className="meta">{TRACKS[p.track] || ""}</span>
        {p.rating ? (
          <span>
            <span className="rating">★ {Number(p.rating).toFixed(1)}</span> · {p.tasks || 0} مهمة منجزة
          </span>
        ) : (
          <span className="meta">ملف جديد — بانتظار أول مهمة</span>
        )}
      </div>
      <div className="card-actions">
        <button
          className={`btn btn-ghost btn-small${favorite ? " is-fav" : ""}`}
          type="button"
          aria-pressed={favorite}
          onClick={() => onToggleFavorite(p)}
        >
          {favorite ? "♥ محفوظ" : "♡ احفظ"}
        </button>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => onDetail(p)}>
          التفاصيل
        </button>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => onShare(p)}>
          مشاركة
        </button>
        {!p.demo && (
          <button
            className="btn btn-ghost btn-small btn-danger"
            type="button"
            onClick={() => onDelete(p)}
          >
            حذف ملفي
          </button>
        )}
      </div>
    </article>
  );
}

export function OpportunityCard({ opportunity: o, favorite, onToggleFavorite, onShare, onDetail, onDelete, onApply }) {
  return (
    <article className={`card track-${o.track}`} data-card-id={`opp-${o.id}`}>
      <div className="badges">
        <span className="badge">{OPP_TYPES[o.type] || o.type}</span>
        {o.demo ? (
          <span className="demo-badge">تجريبي</span>
        ) : (
          <span className="badge badge-soft">فرصتك</span>
        )}
      </div>
      <h3>{o.title}</h3>
      <p className="subtitle">
        {o.org} · {o.city} · {TRACKS[o.track] || ""}
      </p>
      <p>{o.desc}</p>
      <div className="card-foot">
        <span className="pay">{o.pay}</span>
        <button className="btn btn-primary btn-small" type="button" onClick={() => onApply(o)}>
          قدّم الآن
        </button>
      </div>
      <div className="card-actions">
        <button
          className={`btn btn-ghost btn-small${favorite ? " is-fav" : ""}`}
          type="button"
          aria-pressed={favorite}
          onClick={() => onToggleFavorite(o)}
        >
          {favorite ? "♥ محفوظة" : "♡ احفظ"}
        </button>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => onDetail(o)}>
          التفاصيل
        </button>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => onShare(o)}>
          مشاركة
        </button>
        {!o.demo && (
          <button
            className="btn btn-ghost btn-small btn-danger"
            type="button"
            onClick={() => onDelete(o)}
          >
            حذف فرصتي
          </button>
        )}
      </div>
    </article>
  );
}

export function MentorCard({ mentor: m, onRequest }) {
  return (
    <article className="card">
      <div className="card-head">
        <span className="avatar mentor" aria-hidden="true">{initials(m.name)}</span>
        <div>
          <h3>{m.name}</h3>
          <p className="subtitle">{m.title}</p>
        </div>
      </div>
      <div className="badges">
        <span className="badge badge-soft">{TRACKS[m.track] || ""}</span>
        <span className="demo-badge">تجريبي</span>
      </div>
      <p>{m.bio}</p>
      <div className="card-foot">
        <span className="meta">مراجعة معرض أعمال</span>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => onRequest(m)}>
          اطلب مراجعة
        </button>
      </div>
    </article>
  );
}
