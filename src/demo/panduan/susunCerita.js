// Aturan data Panduan alur: merapikan cerita dari backend, mengelompokkan per peran, dan mengingat yang sudah dibuka.
// Tanpa React. Data rusak dibuang atau dikosongkan di sini, sehingga layar tidak pernah memuat "null" atau "undefined".

const KUNCI_SIMPAN = 'demo-panduan-dibuka';
const LABEL_TANPA_PERAN = 'Peran lain';

const FORMAT_TANGGAL = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

const teks = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

/** "2026-12-16" menjadi "Rabu, 16 Desember 2026"; bentuk lain atau tanggal mustahil menjadi string kosong. */
export function rapikanTanggal(nilai) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks(nilai));
  if (!cocok) return '';
  const [tahun, bulan, hari] = cocok.slice(1).map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (tanggal.getUTCMonth() !== bulan - 1 || tanggal.getUTCDate() !== hari) return '';
  return FORMAT_TANGGAL.format(tanggal);
}

/**
 * Cerita tanpa judul dibuang. `bisaDibuka` hanya bila jalurnya jalur dalam aplikasi ("/...") dan perannya ada; jalur yang
 * masih berupa nama menu ditaruh di `menu`. `asli` adalah objek yang diteruskan ke `onPilih`.
 */
export function rapikanCerita(daftar) {
  if (!Array.isArray(daftar)) return [];
  return daftar.flatMap((asli) => {
    const judul = teks(asli?.judul);
    if (!judul) return [];
    const peran = teks(asli.peran);
    const jalur = teks(asli.jalur);
    const id = Number.isFinite(asli.id) ? String(asli.id) : teks(asli.id);
    return [{
      asli,
      kunci: id || `${peran}|${judul}|${jalur}`,
      judul,
      peran,
      ringkas: teks(asli.ringkas),
      tanggal: rapikanTanggal(asli.tanggal),
      menu: jalur.startsWith('/') ? '' : jalur,
      bisaDibuka: Boolean(peran) && jalur.startsWith('/') && !jalur.startsWith('//'),
    }];
  });
}

const labelDariSlug = (peran) => {
  const kata = peran.replace(/[-_]+/g, ' ').trim();
  return kata ? kata[0].toUpperCase() + kata.slice(1) : LABEL_TANPA_PERAN;
};

/** Peran aktif paling atas, lalu urutan `daftarPeran`, lalu peran tak terdaftar; cerita tanpa peran paling bawah. */
export function kelompokkanPerPeran(cerita, daftarPeran, peranAktif) {
  const label = new Map();
  (Array.isArray(daftarPeran) ? daftarPeran : []).forEach((baris) => {
    const peran = teks(baris?.peran);
    if (peran && !label.has(peran)) label.set(peran, teks(baris.label) || labelDariSlug(peran));
  });
  const isi = new Map();
  cerita.forEach((butir) => {
    if (!isi.has(butir.peran)) isi.set(butir.peran, []);
    isi.get(butir.peran).push(butir);
  });
  const urutan = [...new Set([teks(peranAktif), ...label.keys(), ...isi.keys()])].filter((p) => p && isi.has(p));
  if (isi.has('')) urutan.push('');
  return urutan.map((peran) => ({
    peran,
    label: label.get(peran) ?? labelDariSlug(peran),
    aktif: peran !== '' && peran === teks(peranAktif),
    cerita: isi.get(peran),
  }));
}

// Penanda hidup sepanjang sesi tab. Penyimpanan diblokir atau isinya rusak: cukup diingat di memori.
export function bacaDibuka() {
  try {
    const isi = JSON.parse(globalThis.sessionStorage.getItem(KUNCI_SIMPAN));
    return new Set(Array.isArray(isi) ? isi.filter((k) => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

export function simpanDibuka(dibuka) {
  if (dibuka.size === 0) return;
  try {
    globalThis.sessionStorage.setItem(KUNCI_SIMPAN, JSON.stringify([...dibuka]));
  } catch {
    // Penyimpanan diblokir: penanda tetap ada selama halaman tidak dimuat ulang.
  }
}
