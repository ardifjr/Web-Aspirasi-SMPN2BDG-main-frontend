import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

const css = `
.lt {
  --hm-green: #24574a;
  max-width: 560px;
  width: 100%;
  margin: 0 auto;
}
.lt h2, .lt h3 { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }

.lt-head {
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  align-items: center;
  margin-bottom: 14px;
}
.lt-back {
  background: none;
  border: 0;
  cursor: pointer;
  color: var(--ink);
  padding: 6px;
  display: grid;
  place-items: center;
  justify-self: start;
}
.lt-title {
  margin: 0;
  text-align: center;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--ink);
}

.lt-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.lt-label { margin: 0 0 2px; font-size: 0.72rem; color: var(--muted); }
.lt-code {
  margin: 0 0 8px;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 1px;
  color: var(--ink);
}
.lt-badges { display: flex; gap: 8px; flex-wrap: wrap; }
.lt-badge {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
}
.lt-badge.kat { background: #dcebe0; color: var(--hm-green); border-color: #b9d4c0; }

.lt-card h3 { margin: 0 0 12px; font-size: 0.95rem; font-weight: 700; color: var(--ink); }

.lt-steps { list-style: none; margin: 0; padding: 0; }
.lt-step {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  font-size: 0.8rem;
  color: var(--ink);
}
.lt-step:last-child { padding-bottom: 0; }
.lt-dot {
  position: relative;
  z-index: 1;
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--hm-green);
}
.lt-step::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 50%;
  width: 2px;
  height: 100%;
  background: var(--hm-green);
}
.lt-step:last-child::before { display: none; }
.lt-step.todo::before { background: var(--line); }
.lt-step.todo .lt-dot { background: color-mix(in srgb, var(--hm-green) 15%, var(--surface)); }
.lt-step.todo { color: var(--muted); }
.lt-step.now { font-weight: 700; }

.lt-section { margin: 20px 0 10px; font-size: 1.05rem; font-weight: 800; color: var(--ink); }
.lt-bubble {
  background: var(--hm-green);
  color: #fff;
  border-radius: 10px;
  padding: 14px;
  font-size: 0.8rem;
  line-height: 1.55;
  margin-bottom: 14px;
}
.lt-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 0.7rem;
  opacity: 0.85;
}
.lt-isi { white-space: pre-wrap; }
.lt-empty { color: var(--muted); font-size: 0.85rem; margin-bottom: 14px; }
.lt-error { color: #b3261e; font-size: 0.85rem; margin: 16px 0; }
`;

// Status asli dari database: 'diproses' | 'diterima'
const STATUS = ['Terkirim', 'Diproses', 'Aspirasi Diterima'];
const indexStatus = (s) => (s === 'diterima' ? 2 : 1);

const fmtTanggal = (t) =>
  new Date(t).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function LacakTiket() {
  const { kode } = useParams();
  const navigate = useNavigate();

  const [tiket, setTiket] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let batal = false;
    setTiket(null);
    setError('');
    api
      .cekKode(kode || '')
      .then((data) => {
        if (!batal) setTiket(data);
      })
      .catch((e) => {
        if (!batal) setError(e.message);
      });
    return () => {
      batal = true;
    };
  }, [kode]);

  return (
    <>
      <style>{css}</style>

      <section className="lt">
        <div className="lt-head">
          <button type="button" className="lt-back" onClick={() => navigate('/')} aria-label="Kembali">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <h2 className="lt-title">Lacak Tiket</h2>
          <span />
        </div>

        {error && <p className="lt-error">{error}</p>}
        {!error && !tiket && <p className="lt-empty">Memuat...</p>}

        {tiket && (
          <>
            <div className="lt-card">
              <p className="lt-label">Kode tiket</p>
              <p className="lt-code">{tiket.kode_tiket}</p>
              <div className="lt-badges">
                <span className="lt-badge kat">{tiket.kategori}</span>
              </div>
            </div>

            <div className="lt-card">
              <h3>Status</h3>
              <ul className="lt-steps">
                {STATUS.map((s, i) => {
                  const now = indexStatus(tiket.status);
                  return (
                    <li
                      key={s}
                      className={`lt-step ${i > now ? 'todo' : ''} ${i === now ? 'now' : ''}`}
                    >
                      <span className="lt-dot" />
                      {s}
                    </li>
                  );
                })}
              </ul>
            </div>

            <h3 className="lt-section">Balasan Guru BK</h3>
            {tiket.balasan?.length ? (
              tiket.balasan.map((b, i) => (
                <div className="lt-bubble" key={i}>
                  <div className="lt-meta">
                    <span>{b.guru}</span>
                    <span>{fmtTanggal(b.created_at)}</span>
                  </div>
                  <div className="lt-isi">{b.isi}</div>
                </div>
              ))
            ) : (
              <p className="lt-empty">Belum ada balasan.</p>
            )}
          </>
        )}
      </section>
    </>
  );
}
