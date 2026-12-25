// Murid Perlu Perhatian menurut rancangan: lima daftar (absen beruntun, absen tinggi, terlambat berulang, tugas tidak dikumpulkan,
// nilai di bawah KKTP), masing-masing dimuat hanya saat tabnya aktif, satu halaman
// (25 baris) per panggilan, panel rincian murid ("Lihat"), dan dialog Tindak Lanjut. Nama murid hanya tampil di layar ini. Tanpa tombol ekspor dan tanpa
// "Unduh" (menunggu keputusan pemilik). Hitungan per status, kelas terbanyak, dan pola hari datang dari ringkasan tanpa
// nama. Daftar tidak bisa disaring menurut status di server, jadi saringan status rancangan tidak digambar.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, Dialog, Tab, Tabs } from '@mui/material';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { KETERANGAN_HARI_INI_MENUNGGU } from 'src/apps/agenda-akademik/aturanLaporanKalender';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import axiosInstance from 'src/utils/axiosInstance';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import {
  OPSI_KUERI, OPSI_KUERI_NAMA, ambilHitunganPerhatian, ambilPerhatian, ambilRingkasan, kunciHitunganPerhatian, kunciPerhatian, kunciRingkasan, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  BATAS_TANGGAL, JENIS_PERHATIAN, LIMIT_PERHATIAN, uraianPerhatian, PESAN_SEMESTER_BELUM_DIATUR, jenisPerhatianAman, pesanRentang, rentangUntukKirim,
  bolehHalamanBerikutnya, indikatorPerhatian, semesterBelumDiatur, susunDaftarPerhatian, tanggalTampil,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import useBuangDaftarBernamaSaatLepas from 'src/apps/kepala-sekolah/useBuangDaftarBernamaSaatLepas';
import DialogTindakLanjut from 'src/apps/kepala-sekolah/DialogTindakLanjut';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { geserTanggal, inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import KartuDashboard from 'src/apps/kepala-sekolah/desain/KartuDashboard';
import RingkasanHitungan from 'src/apps/kepala-sekolah/perhatian/RingkasanHitungan';
import SisiPerhatian from 'src/apps/kepala-sekolah/perhatian/SisiPerhatian';
import CaraMenghitung from 'src/apps/kepala-sekolah/perhatian/CaraMenghitung';
import RincianMurid from 'src/apps/kepala-sekolah/perhatian/RincianMurid';
import StatusTindakLanjut from 'src/apps/kepala-sekolah/perhatian/StatusTindakLanjut';
import KakiDaftar from 'src/views/apps/kepala-sekolah/kinerja-guru/KakiDaftar';
import { useBarisTampil } from 'src/views/apps/kepala-sekolah/kinerja-guru/useBarisTampil';
import { susunHitungan, totalMuridUntukHitungan } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';

const BANTU_PRIVASI = 'Isi kasus BK tidak ditampilkan di sini. Hanya hitungan.';
const KOSONG = 'Tidak ada murid pada daftar ini untuk rentang yang dipilih.';

const IKON_JENIS = Object.freeze({
  beruntun: 'cal', tinggi: 'chart', terlambat: 'clock', tugas: 'dok', nilai: 'chart',
});
const HARI_PRESET = [7, 14, 30, 60];

// Fungsi biasa (bukan komponen): hasilnya satu pohon dengan baris daftar.
const indikatorMurid = (jenis, baris) => (
  <span className="ph-ev" role="group" aria-label={`Indikator ${baris.nama}`}>
    {indikatorPerhatian(jenis, baris).map((s) => (
      <span className={`ph-ind ${s.aktif ? 'on' : 'off'}`} key={s.label}>
        <small className="l">{s.label}</small>
        <b>{s.nilai}{s.satuan && <i>{` ${s.satuan}`}</i>}</b>
        {s.sub && <small className="isb">{s.sub}</small>}
        {s.aktif && <em className="hit"><Ikon nama="alc" s={12} w={2} />Memenuhi batas</em>}
      </span>
    ))}
  </span>
);

const TombolBuka = ({ baris, onBuka }) => (
  <button type="button" className="bt ph-bt ph-gh" onClick={(e) => { e.stopPropagation(); onBuka(baris, e.currentTarget); }} aria-label={`Tindak lanjut ${baris.nama}`}>
    Tindak lanjut
  </button>
);

export const MuridPerluPerhatianPage = () => {
  const { userId, hariIni, jabatanKecil } = usePenggunaKepsek();
  const aktif = Boolean(userId);
  // Nama murid hanya hidup selama layar ini terbuka: dibuang saat dilepas (kembali, POP, pindah portal, /forbidden).
  useBuangDaftarBernamaSaatLepas(userId);
  const awal = new URLSearchParams(useLocation().search).get('jenis');
  const [jenis, setJenis] = useState(() => jenisPerhatianAman(awal));
  const [halaman, setHalaman] = useState(1);
  const [draf, setDraf] = useState({ dari: null, sampai: null });
  const [rentang, setRentang] = useState(null);
  const [periode, setPeriode] = useState('bawaan');
  const [dialogRentang, setDialogRentang] = useState(false);
  // Murid dipertahankan selama dialog menutup supaya isinya tidak berkedip; `terbuka` yang menentukan tampil.
  const [murid, setMurid] = useState(null);
  const [terbuka, setTerbuka] = useState(false);
  // Panel rincian ("Lihat" dan nama): satu GET per pembukaan, dimuat hanya sesudah dibuka.
  const [rincian, setRincian] = useState(null);
  const [rincianBuka, setRincianBuka] = useState(false);
  const [berhasil, setBerhasil] = useState('');
  const pemicu = useRef(null);
  const judulRef = useRef(null);

  const galatRentang = pesanRentang(draf, hariIni);
  const rentangSiapTerapkan = draf.dari && draf.sampai && galatRentang === null;

  const masukan = { jenis, halaman, limit: LIMIT_PERHATIAN, ...(rentang ?? {}) };
  const daftar = useQuery({
    queryKey: kunciPerhatian(userId, masukan),
    queryFn: ({ signal }) => ambilPerhatian(axiosInstance, masukan, signal),
    enabled: aktif,
    ...OPSI_KUERI_NAMA,
  });
  const ringkas = useQuery({
    queryKey: kunciHitunganPerhatian(userId, rentang),
    queryFn: ({ signal }) => ambilHitunganPerhatian(axiosInstance, rentang, signal),
    enabled: aktif,
    ...OPSI_KUERI,
  });
  // Hanya untuk "N dari M murid" di kartu besar; kuncinya sama dengan Ringkasan, jadi cache dipakai bersama.
  const murid0 = useQuery({
    queryKey: kunciRingkasan(userId), queryFn: ({ signal }) => ambilRingkasan(axiosInstance, signal), enabled: aktif, ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(daftar.error, ringkas.error, murid0.error);
  const hitungan = ringkas.data ? susunHitungan(ringkas.data.data) : null;
  const totalMurid = hitungan ? totalMuridUntukHitungan(murid0.data?.data?.murid, hitungan.total) : null;
  // Daftar lama tidak dirender bersama pesan galat (mis. audit akses gagal): nama tidak ditampilkan.
  const isi = daftar.data && !daftar.isError ? susunDaftarPerhatian(daftar.data) : null;
  const kaki = useBarisTampil(isi?.baris ?? []);

  const buka = (baris, pemicuEl) => {
    pemicu.current = pemicuYangDicatat(pemicuEl);
    setBerhasil('');
    setMurid({ siswaId: baris.siswaId, nama: baris.nama, kelas: baris.kelas });
    setTerbuka(true);
  };
  // Dialog sudah tertutup sepenuhnya (berhasil, ditutup, atau galat): fokus kembali ke pemicu, atau ke judul bila baris hilang.
  const pulihkan = () => {
    if (!pulihkanFokus(pemicu.current)) judulRef.current?.focus();
    pemicu.current = null;
    // Murid dibersihkan setelah transisi tutup selesai, bukan saat tombol ditekan (isi dialog tidak berkedip).
    setMurid(null);
  };

  const bukaRincian = (baris) => {
    setRincian({ siswaId: baris.siswaId, nama: baris.nama, kelas: baris.kelas });
    setRincianBuka(true);
  };

  const ubahJenis = (_e, nilai) => { setJenis(jenisPerhatianAman(nilai)); setHalaman(1); };
  const ubahDraf = (kunci) => (nilai) => setDraf((lama) => ({ ...lama, [kunci]: tanggalKeYMD(nilai) }));
  const terapkan = () => {
    const siap = rentangUntukKirim(draf, hariIni);
    if (!siap) return;
    setRentang(siap);
    setPeriode('khusus');
    setDialogRentang(false);
    setHalaman(1);
  };
  const hapusRentang = () => { setDraf({ dari: null, sampai: null }); setRentang(null); setPeriode('bawaan'); setHalaman(1); };
  /** Preset memakai hari kalender; "Rentang khusus" membuka dialognya. */
  const pilihPeriode = (nilai) => {
    if (nilai === 'khusus') { setDialogRentang(true); return; }
    if (nilai === 'bawaan') { hapusRentang(); return; }
    const hari = Number(nilai);
    setDraf({ dari: null, sampai: null });
    setRentang({ dari: geserTanggal(hariIni, 1 - hari), sampai: hariIni });
    setPeriode(nilai);
    setHalaman(1);
  };
  const opsiPeriode = [
    { nilai: 'bawaan', teks: 'Rentang bawaan' },
    ...HARI_PRESET.map((n) => ({ nilai: String(n), teks: `${n} hari terakhir` })),
    {
      nilai: 'khusus',
      teks: periode === 'khusus' && rentang ? `${tanggalTampil(rentang.dari)} sampai ${tanggalTampil(rentang.sampai)}` : 'Rentang khusus...',
      bisaDiulang: true,
    },
  ].map((o) => ({ ...o, dipilih: o.nilai === periode }));

  const label = JENIS_PERHATIAN.find((j) => j.nilai === jenis)?.label ?? 'Daftar';
  const kartuHasil = (
    <KartuDashboard
      judul={label}
      kelas="ph-isi"
      tanpaKepala
      meta={daftar.data?.meta}
      memuat={daftar.isLoading}
      galat={pesanGalatKueri(daftar)}
      onUlang={() => daftar.refetch()}
      tinggiMuat={200}
    >
      {isi && semesterBelumDiatur(daftar.data.meta) && (
        <div className="kx-nt"><Ikon nama="info" /><span>{PESAN_SEMESTER_BELUM_DIATUR}</span></div>
      )}
      {isi && (
        <>
          <p className="kx-sb ph-def">{uraianPerhatian(jenis, daftar.data.meta?.jendela_hari_sekolah ?? undefined, daftar.data.meta?.ambang)}</p>
          <div className="ph-tool" style={{ justifyContent: 'flex-end', margin: '4px 0 0' }}><CaraMenghitung teks={daftar.data.meta?.cara_hitung} /></div>
        </>
      )}
      {isi && isi.baris.length === 0 && (
        <div className="kx-ok"><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>{KOSONG}</b></div>
      )}
      {isi && isi.baris.length > 0 && (
        <ul className="ph-ls" aria-label={label}>
          {kaki.tampil.map((b) => (
            <li className="ph-r" key={b.siswaId}>
              <span className="ph-av" aria-hidden="true">{inisialNama(b.nama)}</span>
              <span className="ph-nm">
                <button type="button" className="ph-nb" title={b.nama} onClick={() => bukaRincian(b)} aria-label={`Lihat rincian ${b.nama}`}>{b.nama}</button>
                <small>{b.kelas}</small>
                {b.izinMenunggu > 0 && <small>{`${b.izinMenunggu} hari izin menunggu`}</small>}
              </span>
              {indikatorMurid(jenis, b)}
              <span className="ph-fu"><StatusTindakLanjut label={b.statusLabel} warna={b.statusWarna} tanggal={b.tanggalTindakLanjut} /></span>
              <span className="ph-ac">
                <button type="button" className="bt ph-bt ph-gh" onClick={() => bukaRincian(b)} aria-label={`Lihat rincian ${b.nama}`}>Lihat</button>
                <TombolBuka baris={b} onBuka={buka} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {isi && <KakiDaftar {...kaki} satuan="murid" />}
      {isi && (halaman > 1 || isi.adaHalamanBerikutnya) && (
        <div className="kp-hal">
          <Button variant="outlined" size="small" disabled={halaman <= 1 || daftar.isFetching} onClick={() => setHalaman((n) => Math.max(1, n - 1))}>
            Sebelumnya
          </Button>
          <p className="kx-fo">{`Halaman ${halaman}`}</p>
          <Button variant="outlined" size="small" disabled={!bolehHalamanBerikutnya(isi.adaHalamanBerikutnya, halaman) || daftar.isFetching} onClick={() => setHalaman((n) => n + 1)}>
            Berikutnya
          </Button>
        </div>
      )}
    </KartuDashboard>
  );

  return (
    <HalamanKepsek judul="Murid Perlu Perhatian" keterangan={`Daftar murid yang perlu perhatian ${jabatanKecil}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju" tabIndex={-1} ref={judulRef}>Murid Perlu Perhatian</h1>
            <div className="kx-sub"><span>{BANTU_PRIVASI}</span></div>
          </div>
          <div className="kx-acts">
            <div className="ph-per"><Dropdown id="ph-periode" label="Periode" teks={opsiPeriode.find((o) => o.dipilih).teks} opsi={opsiPeriode} onPilih={pilihPeriode} abaikanPilihUlang /></div>
          </div>
        </div>

        {berhasil && <Alert severity="success" role="status" onClose={() => setBerhasil('')}>{berhasil}</Alert>}

        {[daftar.data?.meta, ringkas.data?.meta].some((x) => x?.hari_ini_menunggu === true) && (
          <Alert severity="info">{KETERANGAN_HARI_INI_MENUNGGU}</Alert>
        )}

        {ringkas.isError && (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => ringkas.refetch()}>Coba lagi</Button>}>
            {`Hitungan belum dapat dimuat. ${pesanGalatKueri(ringkas)}`}
          </Alert>
        )}
        {hitungan && <RingkasanHitungan hitungan={hitungan} totalMurid={totalMurid} />}

        <div className={hitungan ? 'ph-ga' : undefined}>
          <section className="kt ph-main ph-kartu">
          <Tabs
            value={jenis}
            onChange={ubahJenis}
            variant="scrollable"
            scrollButtons={false}
            aria-label="Jenis daftar murid perlu perhatian"
            sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
          >
            {JENIS_PERHATIAN.map((j) => (
              <Tab
                key={j.nilai}
                value={j.nilai}
                label={Number.isFinite(hitungan?.perJenis[j.nilai]) ? <>{j.label} <span className="ph-n">{hitungan.perJenis[j.nilai]}</span></> : j.label}
                icon={<Ikon nama={IKON_JENIS[j.nilai]} s={18} w={1.8} />}
                iconPosition="start"
                id={`tab-perhatian-${j.nilai}`}
                aria-controls={`panel-perhatian-${j.nilai}`}
                className="ph-tab"
              />
            ))}
          </Tabs>

          {/* Satu wadah panel per jenis dengan id tetap supaya setiap aria-controls punya target; isi hanya panel aktif. */}
          {JENIS_PERHATIAN.map((j) => (
            <Box
              key={j.nilai}
              role="tabpanel"
              id={`panel-perhatian-${j.nilai}`}
              aria-labelledby={`tab-perhatian-${j.nilai}`}
              hidden={j.nilai !== jenis}
            >
              {j.nilai === jenis && kartuHasil}
            </Box>
          ))}
          </section>
          {hitungan && <SisiPerhatian hitungan={hitungan} />}
        </div>
      </div>

      <Dialog open={dialogRentang} onClose={() => setDialogRentang(false)} maxWidth="xs" fullWidth aria-labelledby="ph-rentang-judul">
        <Box sx={{ p: '24px', display: 'grid', gap: '14px' }}>
          <Box component="h2" id="ph-rentang-judul" sx={{ m: 0, fontSize: '18px', fontWeight: 600 }}>Rentang khusus</Box>
          <Box component="p" sx={{ m: 0 }}>Isi kedua tanggal. Paling lama 400 hari, tidak melewati hari ini.</Box>
          <PemilihTanggal
            id="perhatian-dari"
            name="dari"
            label="Dari"
            value={ymdKeTanggal(draf.dari) ?? null}
            onChange={ubahDraf('dari')}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
          <PemilihTanggal
            id="perhatian-sampai"
            name="sampai"
            label="Sampai"
            value={ymdKeTanggal(draf.sampai) ?? null}
            onChange={ubahDraf('sampai')}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
          {(draf.dari || draf.sampai) && galatRentang && <Alert severity="warning">{galatRentang}</Alert>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button color="inherit" onClick={() => setDialogRentang(false)}>Batal</Button>
            <Button variant="contained" onClick={terapkan} disabled={!rentangSiapTerapkan}>Terapkan</Button>
          </Box>
        </Box>
      </Dialog>

      <RincianMurid buka={rincianBuka} userId={userId} murid={rincian} rentang={rentang} onTutup={() => setRincianBuka(false)} />

      <DialogTindakLanjut
        userId={userId}
        buka={terbuka}
        murid={murid}
        onTutup={() => setTerbuka(false)}
        onBerhasil={(pesan) => { setBerhasil(pesan); setTerbuka(false); }}
        onSelesaiTutup={pulihkan}
      />
    </HalamanKepsek>
  );
};

export default MuridPerluPerhatianPage;
