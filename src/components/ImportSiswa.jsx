import { useRef, useState } from 'react';
import { api } from '../api.js';

const muatExcel = async () => (await import('exceljs')).default;
const norm = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

async function unduhTemplate(rombel) {
  const ExcelJS = await muatExcel();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Siswa');
  ws.columns = [
    { header: 'NISN', width: 16, style: { numFmt: '@' } },
    { header: 'Nama', width: 40 },
    { header: 'Rombel', width: 12 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.addRow(['0000000001', 'CONTOH SISWA (HAPUS BARIS INI)', rombel]);
  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-siswa.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}

// Membaca satu lembar. Mengenali format daftar nama siswa sekolah (judul di atas,
// kolom NISN dan NAMA SISWA, rombel dari tulisan "Kelas : VII-A") maupun template sederhana.
function bacaLembar(ws) {
  let kepala = null;
  for (let r = 1; r <= Math.min(ws.rowCount, 40) && !kepala; r++) {
    const kol = {};
    ws.getRow(r).eachCell((c, n) => {
      const t = norm(c.text);
      if (t === 'nisn') kol.nisn = n;
      else if (['nama', 'nama siswa', 'nama lengkap'].includes(t)) kol.nama = n;
      else if (t === 'rombel') kol.rombel = n;
    });
    if (kol.nisn && kol.nama) kepala = { baris: r, ...kol };
  }
  if (!kepala) return null;

  // Rombel dari bagian judul, misalnya ": VII-A"
  let rombel = '';
  for (let r = 1; r < kepala.baris && !rombel; r++) {
    ws.getRow(r).eachCell((c) => {
      const m = /\b(VIII|VII|IX)\s*-\s*([A-Za-z])\b/.exec(String(c.text));
      if (m && !rombel) rombel = `${m[1].toUpperCase()}-${m[2].toUpperCase()}`;
    });
  }

  // File sekolah biasanya memuat banyak rombel dalam satu lembar: tiap blok diawali
  // "Kelas : VII-B" dan judul kolom diulang. Rombel mengikuti blok terakhir yang terbaca.
  let sekarang = rombel;
  const siswa = [];
  ws.eachRow((row, baris) => {
    if (baris <= kepala.baris) return;
    let adaLabel = false;
    let rbBaris = '';
    row.eachCell((c) => {
      const t = String(c.text);
      if (norm(t) === 'kelas') adaLabel = true;
      const m = /\b(VIII|VII|IX)\s*-\s*([A-Za-z])\b/.exec(t);
      if (m && !rbBaris) rbBaris = `${m[1].toUpperCase()}-${m[2].toUpperCase()}`;
    });
    if (adaLabel && rbBaris) { sekarang = rbBaris; return; }
    if (norm(row.getCell(kepala.nisn).text) === 'nisn') return; // judul kolom yang diulang

    const sel = row.getCell(kepala.nisn);
    // Excel membuang angka 0 di depan jika NISN tersimpan sebagai angka
    const nisn = typeof sel.value === 'number' ? String(sel.value).padStart(10, '0') : String(sel.text).trim();
    const nama = String(row.getCell(kepala.nama).text).trim();
    if (!nisn && !nama) return; // nomor urut tanpa isi (slot kosong)
    // Baris siswa ditandai nomor urut di kolom sebelum NISN (Urt/INDUK). Baris judul halaman
    // yang berulang (nama sekolah, wali kelas, dst.) tidak punya nomor urut, jadi dilewati.
    // Pada template sederhana (NISN di kolom pertama), baris siswa ditandai NISN terisi.
    let urut = false;
    for (let c = 1; c < kepala.nisn; c++) if (/^\d+$/.test(String(row.getCell(c).text).trim())) urut = true;
    if (kepala.nisn > 1 ? !urut : !nisn) return;
    const rb = kepala.rombel ? String(row.getCell(kepala.rombel).text).trim() : sekarang;
    siswa.push({ baris, nisn, nama, rombel: rb });
  });
  return { nama: ws.name, rombel, siswa };
}

export default function ImportSiswa({ contohRombel, onSelesai, onTutup }) {
  const [lembar, setLembar] = useState([]);
  const [pilih, setPilih] = useState(0);
  const [rombel, setRombel] = useState('');
  const [cek, setCek] = useState(null);
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const berkas = useRef(null);

  const terpilih = lembar[pilih];
  const perRombel = {};
  terpilih?.siswa.forEach((s) => { if (s.rombel) perRombel[s.rombel] = (perRombel[s.rombel] || 0) + 1; });
  const tanpaRombel = terpilih ? terpilih.siswa.filter((s) => !s.rombel).length : 0;
  const kirim = () =>
    terpilih.siswa.map((s) => ({ ...s, rombel: s.rombel || rombel }));

  const jalankan = async (aksi) => {
    setSibuk(true); setError('');
    try { await aksi(); }
    catch (err) { setError(err.message); }
    finally { setSibuk(false); }
  };

  const pilihFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    setCek(null); setLembar([]);
    if (!file) return;
    jalankan(async () => {
      const ExcelJS = await muatExcel();
      const wb = new ExcelJS.Workbook();
      try { await wb.xlsx.load(await file.arrayBuffer()); }
      catch { throw new Error('File tidak bisa dibaca. Gunakan format .xlsx'); }
      const semua = wb.worksheets.map(bacaLembar).filter(Boolean);
      // Hanya lembar bernama "KELAS 7/8/9 ..."; lembar lain (rekapitulasi, RMP, dst.) diabaikan.
      // Kalau tidak ada yang bernama begitu (misalnya template), pakai semua lembar yang terbaca.
      const kelasSaja = semua.filter((l) => /^\s*kelas\s*[789]\b/i.test(l.nama));
      const hasil = kelasSaja.length ? kelasSaja : semua;
      if (!hasil.length) throw new Error('Kolom NISN dan Nama tidak ditemukan di file ini');
      setLembar(hasil); setPilih(0); setRombel(hasil[0].rombel);
    });
  };

  const gantiLembar = (e) => {
    const i = Number(e.target.value);
    setPilih(i); setRombel(lembar[i].rombel); setCek(null);
  };

  const periksa = () => jalankan(async () => setCek(await api.importSiswa(kirim(), false)));

  const simpan = () => jalankan(async () => {
    const r = await api.importSiswa(kirim(), true, true);
    if (r.tersimpan) {
      const lewat = r.salah.length
        ? `. ${r.salah.length} baris dilewati karena bermasalah (baris ${r.salah.slice(0, 10).map((s) => s.baris).join(', ')}${r.salah.length > 10 ? ', ...' : ''})`
        : '';
      onSelesai(`Import berhasil: ${r.baru} siswa baru, ${r.diperbarui} diperbarui${lewat}`);
    } else setCek(r);
  });

  return (
    <div className="ds-box" style={{ display: 'grid', gap: 12 }}>
      <b>Import Siswa dari Excel</b>
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        Bisa memakai daftar nama siswa sekolah (kolom NISN dan Nama Siswa, rombel dari tulisan “Kelas : VII-A”) atau template di bawah.
      </p>
      <div className="ds-row-btns">
        <button type="button" className="ds-btn" onClick={() => jalankan(() => unduhTemplate(contohRombel))}>Unduh Template</button>
        <button type="button" className="ds-btn" onClick={onTutup}>Tutup</button>
      </div>
      <label>Pilih file .xlsx
        <input ref={berkas} type="file" accept=".xlsx" onChange={pilihFile} disabled={sibuk} />
      </label>
      {sibuk && <p className="muted">Memproses…</p>}
      {error && <div className="alert">{error}</div>}

      {terpilih && (
        <>
          {lembar.length > 1 && (
            <label>Lembar (sheet)
              <select value={pilih} onChange={gantiLembar}>
                {lembar.map((l, i) => <option key={l.nama} value={i}>{l.nama} · {l.siswa.length} siswa</option>)}
              </select>
            </label>
          )}
          <p style={{ margin: 0 }}>{terpilih.siswa.length} siswa ditemukan di lembar “{terpilih.nama}”.</p>
          {Object.keys(perRombel).length > 0 && (
            <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
              {Object.keys(perRombel).length} rombel terbaca: {Object.entries(perRombel).map(([k, n]) => `${k} (${n})`).join(', ')}
            </p>
          )}
          {tanpaRombel > 0 && (
            <label>Rombel untuk {tanpaRombel} siswa yang rombelnya tidak terbaca
              <input value={rombel} onChange={(e) => { setRombel(e.target.value.toUpperCase()); setCek(null); }} placeholder={contohRombel} />
            </label>
          )}
          {!cek && <button type="button" className="ds-btn fill" onClick={periksa} disabled={sibuk}>Periksa data</button>}
        </>
      )}

      {cek && (
        <>
          <p style={{ margin: 0 }}>{cek.baru} siswa baru · {cek.diperbarui} diperbarui · {cek.salah.length} bermasalah</p>
          {cek.salah.length > 0 && (
            <div className="alert">
              Peringatan: {cek.salah.length} baris bermasalah dan akan dilewati. Baris lain tetap disimpan.
              <ul>
                {cek.salah.slice(0, 20).map((s) => <li key={s.baris}>Baris {s.baris} ({s.nisn || 'tanpa NISN'}): {s.alasan}</li>)}
              </ul>
              {cek.salah.length > 20 && `dan ${cek.salah.length - 20} baris lainnya`}
            </div>
          )}
          {cek.baru + cek.diperbarui > 0 ? (
            <button type="button" className="ds-btn fill" onClick={simpan} disabled={sibuk}>
              Simpan {cek.baru + cek.diperbarui} siswa{cek.salah.length > 0 ? `, lewati ${cek.salah.length} baris bermasalah` : ''}
            </button>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Tidak ada siswa yang bisa disimpan.</p>
          )}
        </>
      )}
    </div>
  );
}
