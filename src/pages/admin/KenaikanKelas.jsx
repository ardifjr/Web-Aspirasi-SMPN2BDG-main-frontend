import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api.js';

const css = `
.kk { --hm-green: #24574a; max-width: 640px; width: 100%; margin: 0 auto; display: grid; gap: 14px; }
.kk h2 { margin: 0; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-size: 1.3rem; font-weight: 800; color: var(--hm-green); }
.kk-box { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; display: grid; gap: 10px; font-size: 0.88rem; }
.kk-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.kk-step.me { font-weight: 800; color: var(--hm-green); }
.kk input { font-size: 0.88rem; }
.kk-btn { font: inherit; font-weight: 700; font-size: 0.8rem; padding: 8px 14px; border-radius: 10px; cursor: pointer; border: 1.5px solid var(--hm-green); background: var(--surface); color: var(--hm-green); }
.kk-go { font: inherit; font-weight: 700; padding: 12px; border-radius: 10px; border: 0; cursor: pointer; background: #b3382c; color: #fff; }
.kk-go:disabled { opacity: 0.5; cursor: default; }
.kk-overlay { position: fixed; inset: 0; z-index: 2000; background: rgba(0, 0, 0, 0.5); display: grid; place-items: center; padding: 20px; }
.kk-modal { background: var(--surface); border-radius: 18px; padding: 24px 20px; width: 100%; max-width: 360px; text-align: center; }
.kk-modal-ico { width: 46px; height: 46px; border-radius: 50%; background: #f9d9d5; color: #b3382c; display: grid; place-items: center; margin: 0 auto 12px; font-size: 1.4rem; font-weight: 800; }
.kk-modal h3 { margin: 0 0 6px; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-size: 1rem; font-weight: 800; color: var(--ink); }
.kk-modal p { margin: 0 0 18px; font-size: 0.82rem; line-height: 1.5; color: var(--ink); }
.kk-modal button { display: block; width: 100%; padding: 12px; border-radius: 10px; font: inherit; font-weight: 700; font-size: 0.9rem; cursor: pointer; }
.kk-modal .ya { background: #b3382c; color: #fff; border: 0; margin-bottom: 10px; }
.kk-modal .batal { background: var(--surface); color: #24574a; border: 1.5px solid #24574a; }
`;

const AKSI = {
  9: { judul: 'Luluskan Kelas 9', arah: 'Kelas 9 → Lulus', kata: 'diluluskan' },
  8: { judul: 'Naikkan ke Kelas 9', arah: 'Kelas 8 → Kelas 9', kata: 'dinaikkan' },
  7: { judul: 'Naikkan ke Kelas 8', arah: 'Kelas 7 → Kelas 8', kata: 'dinaikkan' },
};
const LANGKAH = { 9: 'Kelas 9 lulus', 8: 'Kelas 8 naik ke 9', 7: 'Kelas 7 naik ke 8' };

export default function KenaikanKelas() {
  const kelasAkun = localStorage.getItem('kelas') || '';
  const guru = localStorage.getItem('peran') === 'guru';

  const [st, setSt] = useState(null);
  const [tahun, setTahun] = useState('');
  const [q, setQ] = useState('');
  const [cari, setCari] = useState([]);
  const [tinggal, setTinggal] = useState([]);
  const [konfirmasi, setKonfirmasi] = useState('');
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);

  const muat = () =>
    api.kenaikanStatus()
      .then((s) => { setSt(s); setTahun((t) => t || s.tahun_saran); })
      .catch((e) => setPesan({ teks: e.message }));

  useEffect(() => { if (guru) muat(); }, []);

  // Satu-satunya langkah yang boleh diproses sekarang (urutan 9, 8, 7)
  const berikut = st?.langkah.find((l) => l.boleh);
  const aktif = berikut && (!kelasAkun || berikut.kelas === kelasAkun) ? berikut : null;
  const kelas = aktif?.kelas;

  useEffect(() => { setTinggal([]); setKonfirmasi(''); setQ(''); }, [kelas]);

  useEffect(() => {
    if (!kelas) return;
    if (q.trim().length < 3) { setCari([]); return; }
    let batal = false;
    const t = setTimeout(() => {
      api.kenaikanSiswa(q.trim(), kelas)
        .then((r) => !batal && setCari(r))
        .catch((e) => !batal && setPesan({ teks: e.message }));
    }, 300);
    return () => { batal = true; clearTimeout(t); };
  }, [q, kelas]);

  if (!guru) return <Navigate to="/admin/profil" replace />;


  const buka = (e) => { e.preventDefault(); setTanya(true); };

  const proses = async () => {
    const aksi = AKSI[kelas];
    setTanya(false);
    setSibuk(true); setPesan(null);
    try {
      const r = await api.kenaikan({
        kelas,
        tahun_ajaran: kelas === '9' ? tahun : undefined,
        konfirmasi,
        tinggal_kelas: tinggal.map((s) => s.nisn),
      });
      setPesan({ ok: true, teks: `Berhasil: ${r.jumlah} siswa ${aksi.kata}, ${r.tinggal_kelas} tinggal kelas.` });
      setTinggal([]); setKonfirmasi(''); setQ('');
      muat();
    } catch (err) {
      setPesan({ teks: err.message });
    } finally {
      setSibuk(false);
    }
  };

  return (
    <>
      <style>{css}</style>
      <section className="kk">
        <Link to="/admin/siswa">‹ Kembali ke Data Siswa</Link>
        <h2>Kenaikan Kelas</h2>
        {pesan && <div className={`alert ${pesan.ok ? 'ok' : ''}`}>{pesan.teks}</div>}

        {st && (
          <>
            <div className="kk-box">
              <b>
                {st.berjalan ? `Tahun ajaran ${st.tahun} sedang berjalan`
                  : st.tahun ? `Siklus terakhir: ${st.tahun} (selesai)` : 'Belum pernah diproses'}
              </b>
              <span className="muted">Urutan wajib: kelas 9, lalu 8, lalu 7.</span>
              {st.langkah.map((l) => (
                <div key={l.kelas} className={`kk-row kk-step ${l.kelas === kelas ? 'me' : ''}`}>
                  <span>{LANGKAH[l.kelas]} · {l.jumlah} siswa aktif</span>
                  <span>{l.selesai ? '✔ Selesai' : '⏳ Belum'}</span>
                </div>
              ))}
            </div>

            {!aktif ? (
              <div className="alert">
                Langkah berikutnya adalah {AKSI[berikut.kelas].judul}, yang dipegang akun Kelas {berikut.kelas}.
              </div>
            ) : (
              <>
                <div className="alert">Lakukan hanya di akhir tahun ajaran, setelah database di-backup. Proses ini tidak punya tombol batal.</div>
                <div className="kk-box">
                  <b>{AKSI[kelas].arah}</b>
                  <div className="kk-row"><span>Siswa aktif kelas {kelas}</span><b>{aktif.jumlah - tinggal.length} siswa</b></div>
                </div>

                <div className="kk-box">
                  <b>Siswa tinggal kelas ({tinggal.length})</b>
                  <input type="search" placeholder="Cari nama atau NISN (min. 3 huruf)" value={q} onChange={(e) => setQ(e.target.value)} />
                  {cari.filter((s) => !tinggal.some((t) => t.nisn === s.nisn)).map((s) => (
                    <div className="kk-row" key={s.nisn}>
                      <span>{s.nama} · {s.rombel}</span>
                      <button type="button" className="kk-btn" onClick={() => { setTinggal([...tinggal, s]); setQ(''); }}>Tambah</button>
                    </div>
                  ))}
                  {tinggal.map((s) => (
                    <div className="kk-row" key={s.nisn}>
                      <span><b>{s.nama}</b> · {s.rombel} (tetap)</span>
                      <button type="button" className="kk-btn" onClick={() => setTinggal(tinggal.filter((t) => t.nisn !== s.nisn))}>Hapus</button>
                    </div>
                  ))}
                </div>

                <form className="kk-box" onSubmit={buka}>
                  {kelas === '9' ? (
                    <label>Tahun ajaran yang berakhir
                      <input value={tahun} onChange={(e) => setTahun(e.target.value)} pattern="\d{4}/\d{4}" required />
                    </label>
                  ) : (
                    <div className="kk-row"><span>Tahun ajaran</span><b>{st.tahun}</b></div>
                  )}
                  <label>Ketik {aktif.kata_konfirmasi} untuk konfirmasi
                    <input value={konfirmasi} onChange={(e) => setKonfirmasi(e.target.value)} autoComplete="off" />
                  </label>
                  <button className="kk-go" disabled={sibuk || konfirmasi !== aktif.kata_konfirmasi}>
                    {sibuk ? 'Memproses…' : AKSI[kelas].judul}
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </section>

      {tanya && aktif && (
        <div className="kk-overlay" onClick={() => setTanya(false)}>
          <div className="kk-modal" onClick={(e) => e.stopPropagation()}>
            <div className="kk-modal-ico">!</div>
            <h3>{AKSI[kelas].judul}?</h3>
            <p>
              {aktif.jumlah - tinggal.length} siswa kelas {kelas} akan {kelas === '9' ? 'diluluskan' : 'dinaikkan'}
              {tinggal.length > 0 && `, ${tinggal.length} tetap di kelasnya`}. Tindakan ini tidak bisa dibatalkan.
            </p>
            <button type="button" className="ya" onClick={proses}>Ya, Proses</button>
            <button type="button" className="batal" onClick={() => setTanya(false)}>Batal</button>
          </div>
        </div>
      )}
    </>
  );
}
