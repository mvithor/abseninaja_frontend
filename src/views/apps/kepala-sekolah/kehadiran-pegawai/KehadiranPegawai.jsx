// Kepala sekolah: "Kehadiran Pegawai". Satu panggilan rekap per tanggal (tanpa panggilan per pegawai); riwayat hanya
// dibuka eksplisit untuk SATU pegawai. Saringan dan pencarian bekerja di sisi klien atas data yang sudah dimuat.
// Data kehadiran tidak masuk URL, penyimpanan peramban, atau log, dan cache-nya dibuang saat layar ditinggalkan.
// Sekolah yang belum punya presensi: rekap kosong, tetapi hari ini masih boleh dikoreksi, jadi nama pegawai aktif
// diambil dari rute terlambat (satu permintaan, hanya pada keadaan itu).
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { pilihLabelJabatanKepalaKecil } from 'src/utils/sekolahSesi';
import { adalahYMD } from 'src/apps/agenda-akademik/aturanAgenda';
import { fokusTerlepas, pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import NavigasiTanggal from 'src/apps/admin-sekolah/sesi/NavigasiTanggal';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import { PORTAL_SESI_KEPSEK } from 'src/apps/kepala-sekolah/sesi/portalSesi';
import { opsiRekap, opsiTerlambat } from 'src/apps/presensi-pegawai/kueriPresensi';
import {
  PESAN_FITUR_MATI, STATUS_PRESENSI, daftarKategori, hariIniDiZona, jamDiZona, labelStatus, saringRekap,
} from 'src/apps/presensi-pegawai/aturanPresensi';
import CatatanPemantauan from 'src/apps/presensi-pegawai/CatatanPemantauan';
import { keteranganPresensiMulai } from 'src/apps/presensi-pegawai/presensiMulai';
import { PanelGalat, PanelMemuat } from 'src/apps/presensi-pegawai/PanelKeadaan';
import DialogKoreksi from 'src/apps/presensi-pegawai/kepala/DialogKoreksi';
import DialogRiwayatPegawai from 'src/apps/presensi-pegawai/kepala/DialogRiwayatPegawai';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import RingkasanPegawai from 'src/apps/kepala-sekolah/RingkasanPegawai';
import PegawaiHariIni from 'src/apps/kepala-sekolah/pegawai/PegawaiHariIni';
import PerluPerhatianPegawai from 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai';
import TabelPegawai from 'src/apps/kepala-sekolah/pegawai/TabelPegawai';
import { csvPegawai, urutPegawai } from 'src/apps/kepala-sekolah/pegawai/aturanPegawai';
import { pesanDaftarKosong, tempatKeteranganRekap } from 'src/apps/kepala-sekolah/aturanRekapPegawai';
import { useArahkanBilaTerlarang } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/kh.css';
import 'src/apps/kepala-sekolah/desain/pg.css';

const BARIS_AWAL = 10;

const KehadiranPegawai = () => {
  const userId = useSelector((state) => state.user.userId);
  const jabatanKecil = useSelector(pilihLabelJabatanKepalaKecil);
  const zonaToken = useSchoolTimezone();
  const queryClient = useQueryClient();
  const keluar = useLogout();
  const hariIni = hariIniDiZona(zonaToken);
  const [tanggal, setTanggal] = useState(hariIni);
  const [kategori, setKategori] = useState('');
  const [status, setStatus] = useState('');
  const [cari, setCari] = useState('');
  const [semuaBaris, setSemuaBaris] = useState(false);
  const [riwayat, setRiwayat] = useState(null); // baris pegawai
  const [koreksi, setKoreksi] = useState(null); // { baris, awal, kunci }
  const [pengumuman, setPengumuman] = useState('');
  const pemicu = useRef(null);
  const judulDaftar = useRef(null);
  const penjagaFokus = useRef(null); // tombol baris yang bisa lenyap sesudah rekap dimuat ulang
  const nomorKoreksi = useRef(0);

  const kueri = useQuery({ ...opsiRekap(axiosInstance, userId, tanggal), enabled: adalahYMD(tanggal) });
  const zona = kueri.data?.zona || zonaToken;

  // Kehadiran pegawai tidak boleh bertahan di cache sesudah layar ditinggalkan.
  useEffect(() => () => {
    queryClient.removeQueries({ queryKey: ['kehadiran-pegawai', userId] });
  }, [queryClient, userId]);

  // Baris yang baru dikoreksi bisa pindah keluar 10 baris pertama saat rekap baru tiba: fokus pindah ke judul daftar.
  useEffect(() => {
    const asal = penjagaFokus.current;
    if (!asal) return;
    if (asal.isConnected === false) {
      penjagaFokus.current = null;
      if (fokusTerlepas(document)) judulDaftar.current?.focus();
    } else if (!kueri.isFetching) penjagaFokus.current = null;
  }, [kueri.data, kueri.isFetching]);

  const catatPemicu = (elemen) => { pemicu.current = pemicu.current ?? pemicuYangDicatat(elemen); };
  const kembaliKePemicu = () => {
    const kembali = pemicu.current;
    pemicu.current = null;
    if (kembali) setTimeout(() => pulihkanFokus(kembali, () => judulDaftar.current), 0);
  };

  const bukaKoreksi = (baris, awal, elemen) => {
    catatPemicu(elemen);
    nomorKoreksi.current += 1;
    setKoreksi({ baris, awal, kunci: nomorKoreksi.current });
  };

  const daftar = kueri.data?.daftar ?? [];
  // Tanggal sebelum presensi pertama sekolah: daftar kosong dari server, jadi tidak ada hitungan pegawai.
  const belumDicatat = daftar.length === 0 ? keteranganPresensiMulai(kueri.data?.presensi_mulai, tanggal) : null;
  // Kalimat itu tampil sekali: di bawah angka ringkasan, bukan lagi di daftar.
  const tempatKeterangan = tempatKeteranganRekap(belumDicatat, kueri.data?.ringkasan);
  // Hanya hari ini: server menolak tanggal lain selama sekolah belum punya presensi.
  const koreksiHariIni = !kueri.isError && kueri.data?.presensi_mulai === null && daftar.length === 0 && tanggal === hariIni;
  const aktif = useQuery({ ...opsiTerlambat(axiosInstance, userId), enabled: koreksiHariIni && Boolean(userId) });
  useArahkanBilaTerlarang(koreksiHariIni ? aktif.error : null);
  // Hanya nama dan jabatan: status, jam, dan lokasi belum diketahui sehingga tampil "-".
  const barisDaftar = koreksiHariIni
    ? (aktif.data?.daftar ?? []).map((p) => ({ pegawai_id: p.pegawai_id, nama: p.nama, jabatan: p.jabatan ?? '-' }))
    : daftar;
  // Daftar tanpa rekap tidak punya kategori dan status: saringan itu dikosongkan, hanya pencarian yang berlaku.
  if (koreksiHariIni && (kategori || status)) { setKategori(''); setStatus(''); }
  const tersaring = saringRekap(barisDaftar, { kategori, status, cari });
  const catatanKoreksi = barisDaftar.length > 0
    ? [tempatKeterangan.daftar, 'Koreksi untuk hari ini tetap tersedia.'].filter(Boolean).join(' ')
    : tempatKeterangan.daftar;
  const semuaLibur = daftar.length > 0 && daftar.every((b) => b.status === 'LIBUR');
  const urutan = urutPegawai(tersaring);
  const tampil = semuaBaris ? urutan : urutan.slice(0, BARIS_AWAL);
  const adaSaringan = Boolean(kategori || status || cari);
  const aturUlang = () => { setKategori(''); setStatus(''); setCari(''); };
  /** Tidak melewati hari ini; null dari NavigasiTanggal berarti hari ini. */
  const pindah = (baru) => {
    if (baru === null) setTanggal(hariIni);
    else if (adalahYMD(baru) && baru <= hariIni) setTanggal(baru);
  };
  const unduh = () => {
    // Tanda urutan byte di depan supaya spreadsheet membaca UTF-8.
    const isiBerkas = [String.fromCharCode(0xFEFF), csvPegawai(urutan, tanggal, zona)];
    picuUnduhBlob(new Blob(isiBerkas, { type: 'text/csv;charset=utf-8' }), `kehadiran-pegawai-${tanggal}.csv`);
  };
  const bukaRiwayat = (b, elemen) => { catatPemicu(elemen); setRiwayat(b); };
  const opsi = (nilaiTerpilih, pasangan) => pasangan.map(([nilai, teks]) => ({ nilai, teks, dipilih: nilai === nilaiTerpilih }));
  const opsiKategori = opsi(kategori || 'semua', [['semua', 'Semua kategori'], ...daftarKategori(daftar).map((k) => [k, k])]);
  const opsiStatus = opsi(status || 'semua', [
    ['semua', 'Semua status'], ['MASUK', 'Hadir, termasuk terlambat'], ...STATUS_PRESENSI.map((s) => [s, labelStatus(s)]),
  ]);
  const terpilih = (daftarOpsi) => daftarOpsi.find((o) => o.dipilih)?.teks ?? daftarOpsi[0].teks;

  let isi;
  if (kueri.isPending && adalahYMD(tanggal)) {
    isi = <PanelMemuat teks="Memuat rekap kehadiran..." />;
  } else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={keluar}
      />
    );
  } else if (kueri.data) {
    isi = (
      <Box sx={{ display: 'grid', gap: '48px' }}>
        <RingkasanPegawai ringkasan={kueri.data.ringkasan} tanggal={tanggal} libur={semuaLibur} status={status} onStatus={setStatus} keterangan={tempatKeterangan.ringkasan} tanpaPulang={kueri.data.tanpa_pulang_jumlah} />

        {daftar.length > 0 && (
          <div className="pg-in3">
            <PegawaiHariIni daftar={daftar} onBuka={bukaRiwayat} />
            <PerluPerhatianPegawai userId={userId} daftar={daftar} tanggal={tanggal} hariIni={hariIni} onBuka={bukaRiwayat} />
          </div>
        )}

        <section className="kt pg-main" aria-label="Daftar pegawai">
          <div className="pg-th">
            <div className="pg-tt"><h2 ref={judulDaftar} tabIndex={-1}>Daftar pegawai</h2><span className="pg-cn" role="status">{belumDicatat && barisDaftar.length === 0 ? '' : `${tersaring.length} dari ${barisDaftar.length} pegawai`}</span></div>
            {koreksiHariIni && catatanKoreksi && (
              <div className="kx-nt" role="status">
                <Ikon nama="info" />
                <span>{catatanKoreksi}</span>
              </div>
            )}
            <div className="pg-fs">
              <label className="pg-q" htmlFor="cari-pegawai">
                <span className="vh">Cari nama pegawai</span>
                <Ikon nama="cari" s={18} w={1.8} />
                <input type="search" id="cari-pegawai" placeholder="Cari nama atau jabatan" autoComplete="off" value={cari} onChange={(e) => setCari(e.target.value)} />
              </label>
              {!koreksiHariIni && (
                <>
                  <div className="pg-dk">
                    <Dropdown id="saring-kategori" label="Kategori" teks={terpilih(opsiKategori)} opsi={opsiKategori} onPilih={(v) => setKategori(v === 'semua' ? '' : v)} />
                  </div>
                  <div className="pg-dk">
                    <Dropdown id="saring-status" label="Status" teks={terpilih(opsiStatus)} opsi={opsiStatus} onPilih={(v) => setStatus(v === 'semua' ? '' : v)} />
                  </div>
                </>
              )}
              {adaSaringan && <button type="button" className="kx-lk pg-rs" onClick={aturUlang}>Atur ulang</button>}
            </div>
          </div>
          {koreksiHariIni && (aktif.isPending || aktif.isError) ? (
            <div className="pg-sk">
              {aktif.isError ? (
                <PanelGalat
                  galat={aktif.error}
                  judulFiturMati={PESAN_FITUR_MATI}
                  onUlang={() => aktif.refetch()}
                  mengulang={aktif.isFetching}
                  onMasukUlang={keluar}
                />
              ) : <PanelMemuat teks="Memuat daftar pegawai..." />}
            </div>
          ) : tersaring.length === 0 ? (
            <div className="kx-ok">
              <span className="ico"><Ikon nama="users" s={22} w={1.8} /></span>
              <b>{barisDaftar.length === 0
                ? (koreksiHariIni ? 'Belum ada pegawai aktif.' : pesanDaftarKosong(tempatKeterangan.daftar, Boolean(belumDicatat)))
                : 'Tidak ada pegawai yang cocok'}
              </b>
              {barisDaftar.length > 0 && <button type="button" className="kx-lk" onClick={aturUlang}>Atur ulang penyaring</button>}
            </div>
          ) : (
            <TabelPegawai
              daftar={tampil}
              zona={zona}
              onRiwayat={koreksiHariIni ? undefined : bukaRiwayat}
              onKoreksi={(b, elemen) => bukaKoreksi(b, {
                tanggal, masuk: jamDiZona(b.masuk_at, zona) ?? '', pulang: jamDiZona(b.pulang_at, zona) ?? '',
              }, elemen)}
            />
          )}
          {urutan.length > BARIS_AWAL && (
            <div className="kh-ft">
              <span className="kx-fo" style={{ margin: 0 }}>{semuaBaris ? `Menampilkan semua ${urutan.length} pegawai.` : `Menampilkan ${tampil.length} dari ${urutan.length} pegawai.`}</span>
              <button type="button" className="kx-lk" onClick={() => setSemuaBaris((v) => !v)}>{semuaBaris ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${urutan.length} pegawai`}</button>
            </div>
          )}
        </section>
      </Box>
    );
  }

  return (
    <HalamanKepsek judul="Kehadiran Pegawai" keterangan={`Rekap kehadiran pegawai untuk ${jabatanKecil}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Kehadiran Pegawai</h1>
            <CatatanPemantauan sx={{ mt: 1 }} />
          </div>
          <div className="kx-acts">
            <KonteksPortalSesi.Provider value={PORTAL_SESI_KEPSEK}>
              <NavigasiTanggal tanggal={tanggal} hariIni={hariIni} onUbah={pindah} />
            </KonteksPortalSesi.Provider>
            <button type="button" className="btn" disabled={koreksiHariIni || tersaring.length === 0} onClick={unduh}><Ikon nama="dl" s={18} />Unduh</button>
          </div>
        </div>

        <Box aria-busy={kueri.isFetching}>{isi}</Box>
        <Box role="status" aria-live="polite">
          {pengumuman && <Alert severity="success" onClose={() => setPengumuman('')}>{pengumuman}</Alert>}
        </Box>
      </div>

      {riwayat && (
        <DialogRiwayatPegawai
          buka
          userId={userId}
          pegawai={riwayat}
          zona={zona}
          onTutup={() => { setRiwayat(null); kembaliKePemicu(); }}
          onKoreksi={(awal, elemen) => bukaKoreksi(riwayat, awal, elemen)}
          onMasukUlang={keluar}
        />
      )}
      {koreksi && (
        <DialogKoreksi
          key={koreksi.kunci}
          buka
          nama={koreksi.baris.nama}
          pegawaiId={koreksi.baris.pegawai_id}
          zona={zona}
          awal={koreksi.awal}
          presensiMulai={kueri.data?.presensi_mulai}
          onTutup={() => { setKoreksi(null); if (!riwayat) kembaliKePemicu(); }}
          onBerhasil={() => {
            setPengumuman(`Koreksi untuk ${koreksi.baris.nama} tersimpan dan pegawai diberi tahu.`);
            setKoreksi(null);
            // Bila dibuka dari dialog riwayat, fokus kembali ke dialog itu (dikelola MUI), bukan ke baris di belakangnya.
            if (!riwayat) {
              penjagaFokus.current = pemicu.current;
              kembaliKePemicu();
            }
          }}
        />
      )}
    </HalamanKepsek>
  );
};

export default KehadiranPegawai;
