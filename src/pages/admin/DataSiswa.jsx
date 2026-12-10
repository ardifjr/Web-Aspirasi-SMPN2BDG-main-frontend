import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api.js';
import ImportSiswa from '../../components/ImportSiswa.jsx';

const ROMAWI = { 7: 'VII', 8: 'VIII', 9: 'IX' };

const css = `
.ds { --hm-green: #24574a; max-width: 960px; width: 100%; margin: 0 auto; display: grid; gap: 14px; }
.ds-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.ds-title { margin: 0; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-size: 1.3rem; font-weight: 800; color: var(--hm-green); }
.ds-box { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
.ds-filter { display: flex; gap: 10px; flex-wrap: wrap; }
.ds input, .ds select { font-size: 0.85rem; }
.ds-filter input { flex: 1; min-width: 200px; }
.ds-filter select { width: auto; }
.ds-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.ds-form h3 { grid-column: 1 / -1; margin: 0; font-size: 1rem; font-family: inherit; }
.ds-actions { grid-column: 1 / -1; display: flex; gap: 8px; justify-content: flex-end; }
.ds-btn { font: inherit; font-weight: 700; font-size: 0.8rem; padding: 8px 14px; border-radius: 10px; cursor: pointer; border: 1.5px solid var(--hm-green); background: var(--surface); color: var(--hm-green); }
.ds-btn.fill { background: var(--hm-green); color: #fff; }
.ds-btn:disabled { opacity: 0.5; cursor: default; }
.ds-row-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.ds-table { padding: 0; overflow-x: auto; }
.ds-pages { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 0.8rem; color: var(--muted); }
`;

export default function DataSiswa() {
  const peran = localStorage.getItem('peran');
  const kelasSaya = peran === 'guru' ? localStorage.getItem('kelas') || '' : '';

  const [f, setF] = useState({ q: '', kelas: '', rombel: '', status: 'aktif', halaman: 1 });
  const [hasil, setHasil] = useState(null);
  const [daftarRombel, setDaftarRombel] = useState([]);
  const [form, setForm] = useState(null); // null = form tertutup
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [imporBuka, setImporBuka] = useState(false);
  const [versi, setVersi] = useState(0); // naik = muat ulang

  useEffect(() => {
    let batal = false;
    const t = setTimeout(async () => {
      try {
        const r = await api.siswa(f);
        if (!batal) setHasil(r);
      } catch (err) {
        if (!batal) setPesan({ teks: err.message });
      }
    }, 300);
    return () => { batal = true; clearTimeout(t); };
  }, [f, versi]);

  useEffect(() => {
    api.rombel({ kelas: f.kelas }).then(setDaftarRombel).catch(() => {});
  }, [f.kelas, versi]);

  if (!['guru', 'pengelola'].includes(peran)) return <Navigate to="/admin" replace />;

  const saring = (k) => (e) =>
    setF({ ...f, [k]: e.target.value, halaman: 1, ...(k === 'kelas' ? { rombel: '' } : {}) });
  const isi = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const jalankan = async (aksi, sukses) => {
    setSibuk(true); setPesan(null);
    try {
      await aksi();
      setPesan({ ok: true, teks: sukses });
      setForm(null);
      setVersi((v) => v + 1);
    } catch (err) {
      setPesan({ teks: err.message });
    } finally {
      setSibuk(false);
    }
  };

  const simpan = (e) => {
    e.preventDefault();
    if (form.baru) jalankan(() => api.tambahSiswa(form), 'Siswa ditambahkan');
    else jalankan(() => api.ubahSiswa(form.nisn, form), 'Data siswa diperbarui');
  };

  const ubahStatus = (s, status) => {
    const kata = { pindah: 'pindah', keluar: 'keluar', aktif: 'aktif kembali' }[status];
    if (window.confirm(`Tandai ${s.nama} sebagai ${kata}?`))
      jalankan(() => api.statusSiswa(s.nisn, status), 'Status siswa diperbarui');
  };

  const bukaForm = (data) => { setImporBuka(false); setPesan(null); setForm(data); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const kelasForm = form?.kelas || kelasSaya || '7';

  return (
    <>
      <style>{css}</style>
      <section className="ds">
        <div className="ds-head">
          <h2 className="ds-title">Data Siswa{kelasSaya && ` Kelas ${kelasSaya}`}</h2>
          <div className="ds-row-btns">
            {peran === 'guru' && <Link className="ds-btn" to="/admin/kenaikan" style={{ textDecoration: 'none' }}>Kenaikan Kelas</Link>}
            <button className="ds-btn" onClick={() => { setPesan(null); setForm(null); setImporBuka(true); }}>Import Excel</button>
            <button className="ds-btn fill" onClick={() => bukaForm({ baru: true, nisn: '', nama: '', kelas: kelasSaya || '7', rombel: '' })}>
              + Tambah Siswa
            </button>
          </div>
        </div>

        {pesan && <div className={`alert ${pesan.ok ? 'ok' : ''}`}>{pesan.teks}</div>}

        {imporBuka && (
          <ImportSiswa
            contohRombel={`${ROMAWI[kelasSaya || '7']}-A`}
            onTutup={() => setImporBuka(false)}
            onSelesai={(teks) => { setImporBuka(false); setPesan({ ok: true, teks }); setVersi((v) => v + 1); }}
          />
        )}

        {form && (
          <form className="ds-box ds-form" onSubmit={simpan}>
            <h3>{form.baru ? 'Tambah Siswa' : 'Edit Siswa'}</h3>
            <label>NISN
              <input value={form.nisn} onChange={isi('nisn')} disabled={!form.baru} inputMode="numeric" maxLength={10} pattern="\d{10}" title="10 angka" required />
            </label>
            <label>Nama
              <input value={form.nama} onChange={isi('nama')} maxLength={100} required />
            </label>
            {form.baru && !kelasSaya && (
              <label>Kelas
                <select value={form.kelas} onChange={isi('kelas')}>
                  {['7', '8', '9'].map((k) => <option key={k} value={k}>Kelas {k}</option>)}
                </select>
              </label>
            )}
            <label>Rombel
              <input value={form.rombel} onChange={isi('rombel')} placeholder={`${ROMAWI[kelasForm]}-A`} required />
            </label>
            <div className="ds-actions">
              <button type="button" className="ds-btn" onClick={() => setForm(null)}>Batal</button>
              <button className="ds-btn fill" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        )}

        <div className="ds-box ds-filter">
          <input type="search" placeholder="Cari nama atau NISN" value={f.q} onChange={saring('q')} />
          {!kelasSaya && (
            <select value={f.kelas} onChange={saring('kelas')}>
              <option value="">Semua kelas</option>
              {['7', '8', '9'].map((k) => <option key={k} value={k}>Kelas {k}</option>)}
            </select>
          )}
          <select value={f.rombel} onChange={saring('rombel')}>
            <option value="">Semua rombel</option>
            {daftarRombel.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={f.status} onChange={saring('status')}>
            <option value="aktif">Aktif</option>
            <option value="pindah">Pindah</option>
            <option value="keluar">Keluar</option>
            <option value="lulus">Lulus</option>
          </select>
        </div>

        {!hasil ? (
          <p className="muted center">Memuat…</p>
        ) : (
          <>
            <div className="ds-box ds-table">
              <table>
                <thead><tr><th>NISN</th><th>Nama</th><th>Rombel</th><th>Aksi</th></tr></thead>
                <tbody>
                  {hasil.data.map((s) => (
                    <tr key={s.nisn}>
                      <td data-l="NISN">{s.nisn}</td>
                      <td data-l="Nama">{s.nama}</td>
                      <td data-l="Rombel">{s.rombel}</td>
                      <td data-l="Aksi">
                        <div className="ds-row-btns">
                          <button className="ds-btn" disabled={sibuk} onClick={() => bukaForm({ ...s, baru: false })}>Edit</button>
                          {s.status === 'aktif' && (
                            <>
                              <button className="ds-btn" disabled={sibuk} onClick={() => ubahStatus(s, 'pindah')}>Pindah</button>
                              <button className="ds-btn" disabled={sibuk} onClick={() => ubahStatus(s, 'keluar')}>Keluar</button>
                            </>
                          )}
                          {['pindah', 'keluar'].includes(s.status) && (
                            <button className="ds-btn" disabled={sibuk} onClick={() => ubahStatus(s, 'aktif')}>Aktifkan</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!hasil.data.length && <p className="muted center">Tidak ada data.</p>}
            </div>

            <div className="ds-pages">
              <button className="ds-btn" disabled={f.halaman <= 1} onClick={() => setF({ ...f, halaman: f.halaman - 1 })}>‹ Sebelumnya</button>
              <span>Halaman {hasil.halaman} dari {hasil.total_halaman} · {hasil.total} siswa</span>
              <button className="ds-btn" disabled={f.halaman >= hasil.total_halaman} onClick={() => setF({ ...f, halaman: f.halaman + 1 })}>Berikutnya ›</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
