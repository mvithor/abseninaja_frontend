import { useNavigate, useSearchParams } from 'react-router-dom';
import { Pagination } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import { IconSearch } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { jenisGalatMobile, PESAN_KEADAAN, pesanMobile } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { adaPilihAnak, panggilanAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { useRingkasanAnak } from 'src/apps/wali/dasbor/useAgregat';
import { useSekarang } from 'src/apps/wali/dasbor/useBeranda';
import { URL_WALI } from 'src/apps/wali/navWali';
import AnakTunggal from 'src/apps/wali/pantau/AnakTunggal';
import { KartuSesiPantau, PilihAnak } from 'src/apps/wali/pantau/komponen';
import { BarisTugas, GalatTugas, Ikon, KosongTugas, RangkaTugas } from 'src/apps/wali/tugas/BagianTugas';
import {
  BATAS_DAFTAR, cariTugas, jumlahPerTab, ketDaftarTugas, ketRingkasTugas, KOSONG_TAB, perluDikumpulkan, TAB_TUGAS, urutTugas,
} from 'src/apps/wali/tugas/dataTugas';
import InfoTugas from 'src/apps/wali/tugas/InfoTugas';
import PanelTugas from 'src/apps/wali/tugas/PanelTugas';
import TabTugas from 'src/apps/wali/tugas/TabTugas';
import { useDaftarDasar, useDaftarSaring, useMapelAnak } from 'src/apps/wali/tugas/useTugasWali';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/tugas/tugas.css';

// Sama dengan batas rancangan: di bawahnya panel samping tidak ada dan baris membuka halaman rincian.
const SEMPIT = '(max-width:1100px)';
const BELUM_ADA = Object.freeze({ isPending: true });

/**
 * Keterangan di bawah nama anak pada pemilih. Daftar hanya diambil untuk anak terpilih; anak lain memakai daftar yang
 * sudah ada di cache atau jumlah dari ringkasan server, dan tanpa keduanya tidak diberi keterangan.
 */
const ketAnak = (q, ringkas, terpilih) => {
  if (!q?.data) {
    if (q?.isError) return jenisGalatMobile(q.error) === 'tanpa-kelas' ? 'Belum ada kelas' : 'Belum bisa dimuat';
    if (ringkas) return ketRingkasTugas(ringkas.tertunda);
    return terpilih ? 'Memuat' : undefined;
  }
  const daftar = q.data.data || [];
  return ketDaftarTugas(daftar, (q.data.meta?.total ?? 0) > daftar.length);
};

const TugasWali = () => {
  const navigate = useNavigate();
  const { status: sesi, pesan, timeZone } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const sempit = useMediaQuery(SEMPIT, { noSsr: true });
  const sekarang = useSekarang();
  const status = TAB_TUGAS.some((t) => t.kode === sp.get('status')) ? sp.get('status') : '';
  const mapel = sp.get('mapel') || '';
  const cari = sp.get('q') || '';
  const page = Math.max(1, Number(sp.get('page')) || 1);

  const nama = useNamaAnakBeranda();
  const mentah = nama.data?.data || [];
  const panggil = panggilanAnak(mentah.map((a) => a.nama_siswa));
  const anak = mentah.map((a, i) => ({ id: a.siswa_id, nama: a.nama_siswa, panggil: panggil[i], zona: a.timezone_sekolah }));
  // Tanpa penanda server, `siswa_id` diabaikan: tidak ada pemilih, dan server yang menentukan anaknya.
  const fitur = adaPilihAnak(nama.data);
  const dipilih = (fitur && anak.find((a) => a.id === sp.get('anak'))) || anak[0];
  const siswaId = dipilih?.id ?? '';
  const zona = dipilih?.zona || timeZone;
  const tanpaAnak = Boolean(nama.data) && !anak.length;
  // Galat daftar anak sementara alamat menyebut satu anak: ditahan, supaya tugas anak lain tidak tampil sebagai miliknya.
  const galatAnak = Boolean(sp.get('anak')) && nama.isError && !nama.data;
  const siap = !nama.isPending && !tanpaAnak && !galatAnak;
  const gabungan = useRingkasanAnak({ ambil: fitur && anak.length > 1 });
  const sebutan = dipilih && (fitur || anak.length === 1) ? dipilih.panggil : 'anak';

  const dasar = useDaftarDasar({ ids: fitur ? anak.map((a) => a.id) : [siswaId], diminta: siswaId, fitur, siap });
  const qMapel = useMapelAnak({ siswaId, fitur, siap });
  const daftarMapel = [
    { nilai: '', teks: 'Semua mata pelajaran' },
    ...(qMapel.data?.data || []).map((m) => ({ nilai: String(m.id), teks: m.nama_mapel })),
  ];
  const denganMapel = useDaftarSaring({ siswaId, fitur, mapel, status: '', page: 1, aktif: siap && Boolean(mapel) });
  const acuan = (mapel ? denganMapel : dasar[siswaId]) || BELUM_ADA;
  const semua = acuan.data?.data;
  // Lebih dari satu halaman server: saringan status dan halaman kembali diminta ke server, dan jumlah per tab tidak diketahui.
  const terpotong = Boolean(semua) && (acuan.data.meta?.total ?? 0) > semua.length;
  const dariServer = terpotong && Boolean(status || page > 1);
  const saring = useDaftarSaring({ siswaId, fitur, mapel, status, page, aktif: siap && dariServer });
  const tampil = dariServer ? saring : acuan;

  const dicari = cariTugas(tampil.data?.data || [], cari);
  const baris = urutTugas(!terpotong && status ? dicari.filter((t) => t.status_pengumpulan === status) : dicari);
  const terpilih = baris.find((t) => t.id === sp.get('pilih')) || baris[0];
  const jumlahHalaman = terpotong ? Math.ceil((tampil.data?.meta?.total ?? 0) / BATAS_DAFTAR) : 1;
  const kelas = semua?.[0]?.offering?.kelas;

  const ubah = (isi, replace = false) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    Object.entries(isi).forEach(([kunci, nilai]) => (nilai ? n.set(kunci, nilai) : n.delete(kunci)));
    return n;
  }, { replace });
  const saringUlang = (isi, replace) => ubah({ ...isi, page: '', pilih: '' }, replace);
  // Pilihan lain milik anak sebelumnya (mata pelajaran, pencarian, tugas terpilih) tidak ikut terbawa.
  const pilihAnak = (id) => setSp({ anak: id }, { replace: true });
  const bukaPenuh = (id) => navigate(`${URL_WALI}/tugas/${id}${fitur ? `?anak=${siswaId}` : ''}`, { state: { dariDaftar: true } });
  const bukaBaris = (id) => (sempit ? bukaPenuh(id) : ubah({ pilih: id }, true));
  const hapusSaringan = () => saringUlang({ q: '', mapel: '' });

  const kosong = () => {
    if (!mapel && semua && !semua.length) {
      return <KosongTugas ikon="tugas" judul={`Belum ada tugas untuk ${sebutan}`} teks="Tugas dari guru muncul di sini setelah guru memberikannya." />;
    }
    if (cari || mapel || !KOSONG_TAB[status]) {
      return (
        <KosongTugas
          ikon="cari"
          judul="Tidak ada tugas yang cocok"
          teks="Coba kata kunci lain atau pilih semua mata pelajaran."
          aksi={<button type="button" className="btn" onClick={hapusSaringan}>Hapus penyaring</button>}
        />
      );
    }
    const [ikon, judul, teks] = KOSONG_TAB[status];
    // "Semua sudah dikumpulkan" tidak benar bila ada yang ditutup tanpa dikumpulkan, atau daftarnya belum semua.
    const belumTentu = status === 'BELUM_KUMPUL' && (terpotong || perluDikumpulkan(semua) > 0);
    return <KosongTugas ikon={ikon} judul={judul} teks={belumTentu ? 'Tidak ada tugas yang masih bisa dikumpulkan.' : teks} />;
  };

  const galatDaftar = (q) => {
    const jenis = jenisGalatMobile(q.error);
    if (jenis === 'tanpa-sesi') return <KartuSesiPantau sesi="kosong" />;
    if (jenis === 'tanpa-kelas') {
      return (
        <section className="kt">
          <KosongTugas ikon="tugas" judul={`${sebutan === 'anak' ? 'Anak' : sebutan} belum dimasukkan ke kelas`} teks="Tugas muncul setelah sekolah menetapkan kelasnya. Biasanya diatur admin sekolah di awal semester." />
        </section>
      );
    }
    if (PESAN_KEADAAN[jenis]) return <section className="kt"><KosongTugas ikon="tugas" judul={PESAN_KEADAAN[jenis]} /></section>;
    return <GalatTugas judul="Tugas belum bisa dimuat" pesan={pesanMobile(q.error, 'Data gagal dimuat.')} onUlang={() => q.refetch()} />;
  };

  const bilah = () => {
    if (!anak.length) return null;
    if (anak.length === 1) {
      return <AnakTunggal id={dipilih.id} nama={dipilih.nama} kelas={kelas} />;
    }
    if (fitur) {
      return <PilihAnak daftar={anak.map((a) => ({ id: a.id, nama: a.nama, sub: ketAnak(dasar[a.id], gabungan[a.id]?.tugas, a.id === siswaId) }))} terpilih={siswaId} onPilih={pilihAnak} />;
    }
    return kelas ? (
      <div className="note" role="status">
        <span className="tx"><span>Daftar tugas ini untuk anak di kelas <b>{kelas}</b>. Tugas anak lain belum dapat ditampilkan di halaman ini.</span></span>
      </div>
    ) : null;
  };

  const isi = () => {
    if (galatAnak) return galatDaftar(nama);
    if (tanpaAnak) return <section className="kt"><KosongTugas ikon="tugas" judul={PESAN_KEADAAN['tanpa-anak']} /></section>;
    if (!semua) return acuan.isError ? galatDaftar(acuan) : <RangkaTugas />;
    return (
      <>
        {!terpotong && !mapel && semua.length > 0 && perluDikumpulkan(semua) === 0 && (
          <div className="note" role="status">
            <span className="ico" aria-hidden="true"><Ikon nama="centang" ukuran={22} /></span>
            <div className="tx"><b>Tidak ada tugas yang tertunda</b><span>Semua tugas yang diberikan guru sudah dikumpulkan anak.</span></div>
          </div>
        )}
        <div className="tkctl">
          <TabTugas nilai={status} hitung={terpotong ? null : jumlahPerTab(cariTugas(semua, cari))} total={acuan.data.meta?.total} onUbah={(v) => saringUlang({ status: v })} />
          <div className="tkq">
            <div className="sr">
              <IconSearch size={18} stroke={1.8} aria-hidden="true" />
              <input className="inp" type="search" placeholder="Cari judul tugas" aria-label="Cari judul tugas" autoComplete="off" value={cari} onChange={(e) => saringUlang({ q: e.target.value }, true)} />
            </div>
            <div className="sl">
              <Dropdown
                id="tugas-mapel"
                label="Mata pelajaran"
                teks={daftarMapel.find((o) => o.nilai === mapel)?.teks ?? 'Semua mata pelajaran'}
                opsi={daftarMapel.map((o) => ({ ...o, dipilih: o.nilai === mapel }))}
                onPilih={(v) => saringUlang({ mapel: v })}
                abaikanPilihUlang
              />
            </div>
            {(cari || mapel) && <button type="button" className="btn-t" onClick={hapusSaringan}>Hapus penyaring</button>}
          </div>
        </div>
        {!tampil.data && (tampil.isError ? galatDaftar(tampil) : <RangkaTugas />)}
        {tampil.data && !baris.length && <section className="kt">{kosong()}</section>}
        {tampil.data && baris.length > 0 && (
          <div className="tkm">
            <section className={`kt tkls has-inf${tampil.isPlaceholderData ? ' segar' : ''}`} aria-label="Daftar tugas">
              <div className="kt-h">
                <div>
                  <h2>{`${terpotong && !cari ? tampil.data.meta?.total : baris.length} tugas`}</h2>
                  <div className="ket">
                    {sempit ? 'Ketuk tugas untuk melihat rincian' : 'Pilih tugas untuk melihat rincian di samping'}
                    {terpotong && cari ? '. Pencarian hanya mencakup tugas di halaman ini' : ''}
                  </div>
                </div>
              </div>
              <InfoTugas jenis="daftar" waktu={tampil.dataUpdatedAt} zona={zona} />
              <ul className="tkl">
                {baris.map((t) => (
                  <BarisTugas key={t.id} t={t} sekarang={sekarang} zona={zona} terpilih={t.id === terpilih.id} onPilih={bukaBaris} />
                ))}
              </ul>
              {jumlahHalaman > 1 && (
                <div className="hlm">
                  <Pagination count={jumlahHalaman} page={page} onChange={(_, p) => ubah({ page: p > 1 ? String(p) : '', pilih: '' })} shape="rounded" />
                </div>
              )}
            </section>
            {!sempit && (
              <PanelTugas key={`${siswaId}-${terpilih.id}`} t={terpilih} siswaId={fitur ? siswaId : ''} sekarang={sekarang} zona={zona} onPenuh={bukaPenuh} />
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <PageContainer title="Tugas · Orang Tua / Wali" description="Tugas anak dari guru">
      <div className="bw hal tgs-w" style={VARIABEL}>
        <div className="kepala">
          <div>
            <h1 className="ju">Tugas</h1>
            <div className="sub"><span>Tugas dari guru beserta status pengumpulan dan nilainya. Anak mengumpulkan tugas lewat akun murid.</span></div>
          </div>
        </div>
        {sesi !== 'aktif' ? (
          <KartuSesiPantau sesi={sesi} pesan={pesan} />
        ) : (
          <>
            {bilah()}
            {isi()}
          </>
        )}
      </div>
    </PageContainer>
  );
};

export default TugasWali;
