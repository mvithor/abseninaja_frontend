// Ringkasan kepala sekolah menurut rancangan. Panggilan saat dibuka: /ringkasan, tren (grafik, dan 30 hari untuk garis
// angka utama), per kelas, hitungan perlu perhatian, sesi hari ini, dan rekap pegawai bila fiturnya aktif; daftar nama
// baru diminta saat butirnya dibuka. Tidak ada yang per baris.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { adaFiturAktif } from 'src/utils/sekolahSesi';
import {
  OPSI_KUERI, ambilBantuan, ambilHitunganPerhatian, ambilPerKelas, ambilPerhatian, ambilRingkasan, ambilTren, kunciBantuan,
  kunciHitunganPerhatian, kunciPerKelas, kunciRingkasan, kunciTren, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  PESAN_SEMESTER_BELUM_DIATUR, URL_KEPSEK, adalahHariLibur, blokKepalaGalat, keadaanBlok, labelPekanEfektif, labelSemester,
  metaKartu, semesterBelumDiatur, susunDaftarPerhatian, susunPerKelas, susunPmb, susunTren, teksDiperbarui,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { kapital } from 'src/apps/kepala-sekolah/jabatan';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import { opsiRekap } from 'src/apps/presensi-pegawai/kueriPresensi';
import { judulTanggal } from 'src/apps/admin-sekolah/dasbor/aturan/waktu';
import { pesanGalatSesi } from 'src/apps/admin-sekolah/sesi/api';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import PanelRincian from 'src/apps/admin-sekolah/sesi/PanelRincian';
import { useBuangRincianKepsek, useDaftarSesiKepsek } from 'src/apps/kepala-sekolah/sesi/kueriSesiKepsek';
import { PORTAL_SESI_KEPSEK } from 'src/apps/kepala-sekolah/sesi/portalSesi';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { GalatKp, PESAN_TERSIMPAN } from 'src/apps/kepala-sekolah/desain/Kartu';
import AngkaUtama from 'src/apps/kepala-sekolah/ringkasan/AngkaUtama';
import KartuSesi from 'src/apps/kepala-sekolah/ringkasan/KartuSesi';
import KartuTren from 'src/apps/kepala-sekolah/ringkasan/KartuTren';
import KartuPerhatian from 'src/apps/kepala-sekolah/ringkasan/KartuPerhatian';
import KartuKelas from 'src/apps/kepala-sekolah/ringkasan/KartuKelas';
import { KartuBk, KartuPmb } from 'src/apps/kepala-sekolah/ringkasan/KartuLayanan';
import {
  csvRingkasan, muridHariIni, pegawaiHariIni, ringkasSesiHariIni, susunBatang,
} from 'src/apps/kepala-sekolah/ringkasan/aturanRingkasan';
import { garisMurid, hariSudahFinal, jendelaHari, susunKelas, umurTertua } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/sk.css';

const BERUNTUN = Object.freeze({ jenis: 'beruntun', halaman: 1 });
const PESAN_BLOK = 'Bagian ini belum dapat dimuat.';
// Garis 7 hari sekolah di angka utama diambil dari tren 30 hari (sama kuncinya dengan pilihan 30 hari di grafik).
const HARI_GARIS = 30;

export const RingkasanKepalaSekolah = () => {
  const { userId, jabatan, jabatanKecil, namaSekolah, hariIni } = usePenggunaKepsek();
  const fiturPegawai = useSelector((state) => adaFiturAktif(state.user?.fiturAktif, 'presensi_pegawai'));
  const navigate = useNavigate();
  const aktif = Boolean(userId);
  const [hari, setHari] = useState(7);
  const [bukaMurid, setBukaMurid] = useState(false);
  const [sesiDibuka, setSesiDibuka] = useState(null);

  const ringkasan = useQuery({
    queryKey: kunciRingkasan(userId), queryFn: ({ signal }) => ambilRingkasan(axiosInstance, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const tren = useQuery({
    queryKey: kunciTren(userId, hari), queryFn: ({ signal }) => ambilTren(axiosInstance, hari, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const perKelas = useQuery({
    queryKey: kunciPerKelas(userId, null), queryFn: ({ signal }) => ambilPerKelas(axiosInstance, null, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const trenGaris = useQuery({
    queryKey: kunciTren(userId, HARI_GARIS), queryFn: ({ signal }) => ambilTren(axiosInstance, HARI_GARIS, signal), enabled: aktif, ...OPSI_KUERI,
  });
  const hitungan = useQuery({
    queryKey: kunciHitunganPerhatian(userId), queryFn: ({ signal }) => ambilHitunganPerhatian(axiosInstance, null, signal), enabled: aktif, ...OPSI_KUERI,
  });
  // Kunci sendiri dan gcTime 0: nama murid dibuang begitu Ringkasan dilepas, tidak dipakai bersama halaman daftar.
  const beruntun = useQuery({
    queryKey: ['kepala-sekolah', userId, 'perlu-perhatian', bukaMurid ? 'ringkasan' : 'ringkasan-tutup'],
    queryFn: ({ signal }) => ambilPerhatian(axiosInstance, BERUNTUN, signal),
    enabled: aktif && bukaMurid,
    ...OPSI_KUERI,
    gcTime: 0,
  });
  const pegawai = useQuery({ ...opsiRekap(axiosInstance, userId, undefined), enabled: aktif && fiturPegawai, gcTime: 0 });
  const sesi = useDaftarSesiKepsek(null);
  // Jam final dari server (satu bacaan tetap, kunci yang sama dengan halaman Bantuan): penanda hari final untuk baris selisih.
  const bantuan = useQuery({
    queryKey: kunciBantuan(userId), queryFn: ({ signal }) => ambilBantuan(axiosInstance, signal), enabled: aktif, ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(ringkasan.error, tren.error, perKelas.error, beruntun.error, trenGaris.error, hitungan.error, bantuan.error);

  const data = ringkasan.data?.data;
  const muat = ringkasan.isLoading;
  const galatRingkasan = pesanGalatKueri(ringkasan);
  const ulang = () => ringkasan.refetch();
  // Data lama tetap tampil bila penyegaran gagal (dengan pernyataan di atas); tanpa data, kartunya menyatakan galat.
  const gagalTanpaData = data ? '' : galatRingkasan;
  const galatBlok = (nama) => gagalTanpaData || (keadaanBlok(data?.[nama]) === 'galat' ? PESAN_BLOK : '');

  const murid = data ? muridHariIni(data.murid, data.hari) : null;
  const izinBlok = data?.izin_menunggu;
  const tertua = umurTertua(izinBlok?.tertua_diajukan_at, data?.hari?.tanggal ?? hariIni, ringkasan.data?.meta?.zona);
  const izin = keadaanBlok(izinBlok) === 'ok' ? { murid: izinBlok.murid ?? null, pegawai: izinBlok.pegawai ?? null, tertua } : null;
  const bkAda = keadaanBlok(data?.bk) === 'ok';
  const bkTerbuka = bkAda ? data.bk.terbuka ?? null : null;
  const bkDiproses = bkAda ? data.bk.diproses ?? null : null;
  const garis = trenGaris.data ? garisMurid(susunTren(trenGaris.data.data).titik, data?.hari?.tanggal ?? hariIni, murid?.persen ?? null) : null;
  const jumlahSering = hitungan.data?.data?.per_jenis?.beruntun;
  const pmb = susunPmb({ data: data?.pmb });
  const rekap = pegawaiHariIni(pegawai.data?.ringkasan);
  // Sakelar presensi pegawai mati (juga bila sesi lama masih mengira aktif): kartunya tidak ditampilkan.
  const tampilPegawai = fiturPegawai && !pegawai.error?.info?.fiturMati;

  const kelasHari = perKelas.data ? susunPerKelas(perKelas.data) : null;
  const kelas = kelasHari ? susunKelas(kelasHari.baris) : null;

  const galatSesi = sesi.isError ? pesanGalatSesi(sesi.error) : null;
  const tolakSesi = Boolean(galatSesi && (galatSesi.belumTersedia || [403, 404].includes(galatSesi.status)));
  // 6c: akses ditutup membuang rincian yang sudah diunduh dan menutup panel (sama dengan halaman Sesi).
  useBuangRincianKepsek(tolakSesi);
  if (tolakSesi && sesiDibuka) setSesiDibuka(null);
  const dataSesi = tolakSesi ? undefined : sesi.data;
  const ringkasSesi = dataSesi?.meta.keadaan === 'ada' && dataSesi.daftar.length ? ringkasSesiHariIni(dataSesi.daftar) : null;

  const tanggal = data?.hari?.tanggal ?? hariIni;
  // Selama hari berjalan selisih "dari kemarin" tidak tampil; baru sesudah jam final server (sama dengan dasbor admin).
  const hariFinal = hariSudahFinal({
    diperbaruiPada: ringkasan.data?.meta?.diperbarui_pada, zona: ringkasan.data?.meta?.zona, tanggal, jamFinal: bantuan.data?.data?.angka?.jam_final,
  });
  const diperbarui = teksDiperbarui(ringkasan.data?.meta);
  const kepala = [labelSemester(data?.semester), labelPekanEfektif(data?.pekan_efektif)].filter(Boolean);
  const semesterKosong = semesterBelumDiatur(tren.data?.meta)
    || keadaanBlok(data?.semester) === 'belum_diatur' || keadaanBlok(data?.pekan_efektif) === 'belum_diatur';

  const muatUlang = () => {
    [ringkasan, tren, trenGaris, perKelas, hitungan, sesi].forEach((k) => k.refetch());
    if (fiturPegawai) pegawai.refetch();
  };
  const unduh = () => {
    const isi = csvRingkasan({
      sekolah: namaSekolah, tanggal, murid, pegawai: rekap, izin, bk: bkTerbuka, sesi: ringkasSesi, kelas: kelas?.semua, pmb,
    });
    // Tanda urutan byte di depan supaya spreadsheet membaca UTF-8.
    picuUnduhBlob(new Blob([String.fromCharCode(0xFEFF), isi], { type: 'text/csv;charset=utf-8' }), `ringkasan-${tanggal}.csv`);
  };

  return (
    <HalamanKepsek judul={`Ringkasan ${jabatan}`} keterangan={`Ringkasan sekolah untuk ${jabatanKecil}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Ringkasan</h1>
            <div className="kx-sub">
              <span><Ikon nama="cal" /><span>{judulTanggal(tanggal)}</span></span>
              {kepala.map((teks) => <span key={teks} style={{ display: 'contents' }}><i className="dot" /><span>{teks}</span></span>)}
              {adalahHariLibur(data?.hari?.sifat) && <span className="kx-lib">Libur</span>}
            </div>
          </div>
          <div className="kx-acts">
            <span className="kx-upd">
              <span>{diperbarui}</span>
              <button type="button" className="kx-ib" aria-label="Muat ulang" title="Muat ulang" onClick={muatUlang}><Ikon nama="ref" s={18} /></button>
            </span>
            <button type="button" className="btn" disabled={!data} onClick={unduh}><Ikon nama="dl" s={18} />Unduh ringkasan</button>
          </div>
        </div>

        {galatRingkasan && <GalatKp judul="Ringkasan belum bisa dimuat" pesan={galatRingkasan} onUlang={ulang} />}
        {galatRingkasan && data && <p className="kx-fo" role="status">{PESAN_TERSIMPAN}</p>}
        {blokKepalaGalat(data).map((b) => <GalatKp key={b.kunci} judul={b.label} pesan={PESAN_BLOK} onUlang={ulang} />)}
        {semesterKosong && <div className="kx-nt" style={{ marginTop: 0 }}><Ikon nama="info" /><span>{PESAN_SEMESTER_BELUM_DIATUR}</span></div>}

        <AngkaUtama
          murid={gagalTanpaData ? { keadaan: 'galat' } : murid}
          garis={garis}
          tanggal={tanggal}
          final={hariFinal}
          userId={userId}
          pegawai={tampilPegawai ? { data: rekap, galat: pegawai.isError && !rekap ? PESAN_BLOK : '', onUlang: () => pegawai.refetch() } : null}
          onUlang={ulang}
          izin={{ data: izin, tertua, galat: galatBlok('izin_menunggu') }}
          bk={data || galatRingkasan ? { terbuka: bkTerbuka, diproses: bkDiproses, galat: galatBlok('bk') } : null}
          meta={{ murid: metaKartu('murid', ringkasan.data), izin: metaKartu('izin_menunggu', ringkasan.data), bk: metaKartu('bk', ringkasan.data) }}
          memuat={{ murid: muat, pegawai: pegawai.isLoading && fiturPegawai }}
        />

        <KartuSesi
          keadaan={dataSesi?.meta.keadaan === 'ada' ? 'tanpa_sesi' : dataSesi?.meta.keadaan}
          ringkas={ringkasSesi}
          memuat={!dataSesi && !galatSesi}
          galat={galatSesi?.pesan ?? ''}
          adaData={Boolean(dataSesi)}
          onUlang={galatSesi?.bisaUlang ? () => sesi.refetch() : undefined}
          diperbarui={teksDiperbarui({ diperbarui_pada: dataSesi?.meta.diperbaruiPada, zona: dataSesi?.meta.zona })}
          onBuka={(sesiId) => setSesiDibuka(sesiId)}
          onSemua={() => navigate(`${URL_KEPSEK.ringkasan}/sesi`)}
        />

        <div className="kx-g">
          <KartuTren
            hari={hari}
            onHari={setHari}
            tren={tren.data ? susunBatang(susunTren(tren.data.data)) : null}
            memuat={tren.isLoading}
            galat={pesanGalatKueri(tren)}
            onUlang={() => tren.refetch()}
          />
          <KartuPerhatian
            terbuka={bukaMurid}
            onBuka={() => setBukaMurid((v) => !v)}
            murid={{
              jumlah: Number.isFinite(jumlahSering) ? jumlahSering : null,
              memuat: beruntun.isLoading,
              onUlang: () => beruntun.refetch(),
              galat: pesanGalatKueri(beruntun),
              baris: beruntun.data ? susunDaftarPerhatian(beruntun.data).baris : [],
            }}
            kelas={kelas?.pantau[0] ?? null}
            jendela={jendelaHari(hitungan.data?.meta, beruntun.data?.meta)}
            rataSekolah={murid?.persen ?? null}
            izin={izin}
            memuat={muat || perKelas.isLoading}
            jabatan={kapital(jabatanKecil)}
            galatKelas={pesanGalatKueri(perKelas)}
            onUlangKelas={() => perKelas.refetch()}
          />
          <KartuKelas
            kelas={kelas}
            libur={Boolean(kelasHari?.libur)}
            tanpaData={Boolean(kelasHari?.tanpaData)}
            memuat={perKelas.isLoading}
            galat={pesanGalatKueri(perKelas)}
            onUlang={() => perKelas.refetch()}
          />
          <KartuPmb pmb={pmb} memuat={muat} galat={galatBlok('pmb')} onUlang={ulang} diperbarui={diperbarui} />
          <KartuBk terbuka={bkTerbuka} diproses={bkDiproses} memuat={muat} galat={galatBlok('bk')} onUlang={ulang} diperbarui={diperbarui} />
        </div>
      </div>

      <KonteksPortalSesi.Provider value={PORTAL_SESI_KEPSEK}>
        {!tolakSesi && (
          <PanelRincian
            sesiId={sesiDibuka}
            tanggal={dataSesi?.meta.tanggal ?? hariIni}
            sesiAwal={dataSesi?.daftar.find((s) => s.sesiId === sesiDibuka) ?? null}
            meta={dataSesi?.meta ?? null}
            onTutup={() => setSesiDibuka(null)}
          />
        )}
      </KonteksPortalSesi.Provider>
    </HalamanKepsek>
  );
};

export default RingkasanKepalaSekolah;
