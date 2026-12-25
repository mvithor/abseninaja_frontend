// Potongan halaman Laporan Kalender yang dipakai portal kepala sekolah dan guru: rangka muat, kartu galat dan kosong, gulir ke
// rincian, dan keadaan satu sumber rincian.
import { PESAN_KEHADIRAN_KOSONG } from '../../../waka-kurikulum/lapkal/aturanLapkal';
import { PESAN_SIAP_COBA_LAGI } from '../../apiKinerjaGuru';
import { pesanBatasLaju } from '../../apiLaporanKalender';
import { GalatKp } from '../../desain/Kartu';
import IkonLaporan from '../IkonLaporan';

const PESAN_TERPUTUS = 'Sambungan ke data kalender terputus. Pilihan semester dan tingkat tidak berubah.';
const JENIS_TERPUTUS = Object.freeze(['jaringan', 'galat_server']);

/**
 * Selagi hari ini menunggu jam pulang, rentang bisa belum punya satu pun hari: rincian kosongnya diberi keterangan, bukan tabel
 * kosong. Server lama tidak mengirim kuncinya, jadi tidak berubah.
 */
export const pesanSaatMenunggu = (kueri) => (kueri.data?.hari_ini_menunggu === true ? { pesanKosong: PESAN_KEHADIRAN_KOSONG } : {});

export const susunRangka = () => (
  <div className="lk-skw" aria-busy="true">
    <span className="sk" style={{ height: 56, borderRadius: 12, maxWidth: 360 }} />
    <span className="sk" style={{ height: 200, borderRadius: 12 }} />
    <span className="sk" style={{ height: 260, borderRadius: 12 }} />
  </div>
);

const pesanGalat = (galat, tertahan, sisa) => {
  if (galat.jenis === 'batas_laju') return tertahan ? pesanBatasLaju(sisa) : PESAN_SIAP_COBA_LAGI;
  return JENIS_TERPUTUS.includes(galat.jenis) ? PESAN_TERPUTUS : galat.pesan;
};

// Fungsi penyusun (bukan komponen) agar kartu tampil langsung pada pohon halaman.
export const susunKartuGalat = ({
  galat, tertahan, sisa, onUlang,
}) => (
  <section className="kt lk-c">
    <GalatKp
      judul="Laporan kalender belum bisa dimuat"
      pesan={pesanGalat(galat, tertahan, sisa)}
      onUlang={galat.bisaCobaLagi ? onUlang : undefined}
      ulangDikunci={tertahan ? sisa : 0}
    />
  </section>
);

export const susunKosong = () => (
  <section className="kt lk-c">
    <div className="kx-ok">
      <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
      <b>Kalender semester belum diatur</b>
      <span>Pekan efektif dihitung dari kalender sekolah. Admin sekolah perlu mengatur tanggal semester dan agendanya lebih dulu.</span>
    </div>
  </section>
);

/** Gulir ke bagian dengan memperhitungkan kepala melekat (92 px di komputer, 72 px di ponsel). */
export function gulirKe(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const geser = window.matchMedia('(max-width: 720px)').matches ? 72 : 92;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - geser) });
}

// Keadaan satu sumber rincian: memuat, galat (sudah berupa kalimat), dan cara mengulang.
export const sumberDari = (kueri, { tertahan, sisa, aktif }) => ({
  memuat: aktif && kueri.isLoading,
  galat: aktif && kueri.isError && !kueri.data ? pesanGalat(kueri.error.info ?? { jenis: 'galat_server', pesan: '' }, tertahan, sisa) : '',
  onUlang: () => kueri.refetch(),
  ulangDikunci: tertahan ? sisa : 0,
});
