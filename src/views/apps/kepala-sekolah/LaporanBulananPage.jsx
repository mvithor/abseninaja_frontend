// Laporan Bulanan menurut rancangan: pilihan bulan di kepala, ringkasan dan Temuan di kiri, Unduh laporan di kanan. HANYA
// persona kepala sekolah (rute di bawah dashboard/kepala-sekolah dengan portal kepala-sekolah). Bulan berasal dari server
// (hanya bulan yang punya laporan), jadi bulan depan tidak pernah dikirim. Nama murid dan guru hanya ada di dalam PDF.
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp, PESAN_TERSIMPAN } from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/laporan/lb.css';
import {
  LAMPIRAN, persenTampil, statusKartu, statusLaporan,
} from 'src/apps/kepala-sekolah/aturanLaporanBulanan';
import {
  OPSI_KUERI_LAPORAN, ambilDaftarBulan, ambilLaporanBulanan, kunciDaftarBulan, kunciLaporanBulanan, pesanBatasLaju,
  unduhLaporanBulanan,
} from 'src/apps/kepala-sekolah/apiLaporanBulanan';
import { PESAN_SIAP_COBA_LAGI } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import IkonLaporan from 'src/apps/kepala-sekolah/laporan/IkonLaporan';
import KartuRingkasanBulanan from 'src/apps/kepala-sekolah/laporan/KartuRingkasanBulanan';
import PilihBulan from 'src/apps/kepala-sekolah/laporan/PilihBulan';
import TemuanBulanan from 'src/apps/kepala-sekolah/laporan/TemuanBulanan';
import UnduhBulanan from 'src/apps/kepala-sekolah/laporan/UnduhBulanan';

const UNDUHAN_AWAL = Object.freeze({ sedang: false, galat: null, nama: '' });
const JUDUL = 'Laporan Bulanan';
const SUB = 'Ringkasan kehadiran satu bulan dan laporan lengkap dalam PDF';
const PESAN_TERPUTUS = 'Sambungan ke data laporan terputus. Pilihan bulan dan lampiran tidak berubah.';
const JENIS_TERPUTUS = Object.freeze(['jaringan', 'galat_server']);

const Rangka = () => (
  <div className="lb-sk" aria-busy="true">
    <span className="sk" style={{ height: 220, borderRadius: 12 }} />
    <span className="sk" style={{ height: 180, borderRadius: 12 }} />
    <span className="sk" style={{ height: 240, borderRadius: 12 }} />
  </div>
);

// Fungsi penyusun (bukan komponen) agar GalatKp tampil langsung pada pohon halaman.
const susunKartuGalat = ({
  galat, tertahan, sisa, onUlang,
}) => {
  const batasLaju = galat.jenis === 'batas_laju';
  const pesan = batasLaju ? (tertahan ? pesanBatasLaju(sisa) : PESAN_SIAP_COBA_LAGI) : (JENIS_TERPUTUS.includes(galat.jenis) ? PESAN_TERPUTUS : galat.pesan);
  return (
    <section className="kt lb-c">
      <GalatKp judul="Laporan bulanan belum bisa dimuat" pesan={pesan} onUlang={galat.bisaCobaLagi ? onUlang : undefined} ulangDikunci={tertahan ? sisa : 0} />
    </section>
  );
};

/** Gulir ke bagian dengan memperhitungkan kepala melekat (92 px di komputer, 72 px di ponsel). */
function gulirKe(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const geser = window.matchMedia('(max-width: 720px)').matches ? 72 : 92;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - geser) });
}

export const LaporanBulananPage = () => {
  const { userId } = usePenggunaKepsek();
  const [dipilih, setDipilih] = useState(null);
  const [lampiran, setLampiran] = useState(() => LAMPIRAN.map((l) => l.nomor));
  const [unduhan, setUnduhan] = useState(UNDUHAN_AWAL);
  // Kunci sinkron: dua klik pada satu putaran render tidak boleh mengirim dua permintaan.
  const sedangRef = useRef(false);
  const pengontrolRef = useRef(null);
  useEffect(() => () => pengontrolRef.current?.abort(), []);

  const daftarKueri = useQuery({
    queryKey: kunciDaftarBulan(userId),
    queryFn: ({ signal }) => ambilDaftarBulan(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN,
  });
  const daftar = daftarKueri.data ?? null;
  // Bulan terbaru yang punya laporan; pilihan pengguna dipakai selama masih ada di daftar.
  const bulan = daftar?.bulan.find((b) => b.bulan === dipilih)?.bulan ?? daftar?.bulan[0]?.bulan ?? null;
  const itemBulan = daftar?.bulan.find((b) => b.bulan === bulan) ?? null;

  const kueri = useQuery({
    queryKey: kunciLaporanBulanan(userId, bulan),
    queryFn: ({ signal }) => ambilLaporanBulanan(axiosInstance, bulan, signal),
    enabled: Boolean(userId) && Boolean(bulan),
    ...OPSI_KUERI_LAPORAN,
  });
  useArahkanBilaTerlarang(daftarKueri.error, kueri.error, { info: unduhan.galat });

  // Selama Retry-After berlaku semua tombol kirim terkunci, dan pesan 429 menghitung mundur.
  const sisa = useSisaTenggat(CAKUPAN.laporanBulanan);
  const tertahan = sisa > 0;
  const ringkasan = kueri.data ?? null;
  const galat = kueri.isError ? kueri.error.info : null;
  const tanpaSemester = galat?.jenis === 'tanpa_semester';
  const bisaUnduh = Boolean(userId) && Boolean(ringkasan);

  const unduh = async () => {
    if (sedangRef.current || !bisaUnduh || tertahan) return;
    sedangRef.current = true;
    const pengontrol = new AbortController();
    pengontrolRef.current = pengontrol;
    setUnduhan({ ...UNDUHAN_AWAL, sedang: true });
    try {
      const hasil = await unduhLaporanBulanan(
        axiosInstance, { bulan, lampiran, namaBerkas: ringkasan.namaBerkas }, { signal: pengontrol.signal },
      );
      setUnduhan({ ...UNDUHAN_AWAL, nama: hasil.dibatalkan ? '' : hasil.nama });
    } catch (err) {
      setUnduhan({ ...UNDUHAN_AWAL, galat: err.info ?? { pesan: err.message, bisaCobaLagi: true } });
    } finally {
      sedangRef.current = false;
    }
  };

  const pilihBulan = (nilai) => {
    setDipilih(nilai);
    setUnduhan(UNDUHAN_AWAL);
  };
  const ubahLampiran = (nomor, dipilihNomor) => {
    setLampiran((lama) => (dipilihNomor ? [...lama, nomor] : lama.filter((n) => n !== nomor)));
    setUnduhan(UNDUHAN_AWAL);
  };

  const keteranganBulan = () => {
    const status = statusKartu(statusLaporan(ringkasan, itemBulan?.sementara)).teks;
    return ringkasan && ringkasan.gerbang.persen !== null ? `${status} · Gerbang ${persenTampil(ringkasan.gerbang.persen)}%` : status;
  };

  let isi;
  if (daftarKueri.isError && !daftar) {
    isi = susunKartuGalat({
      galat: daftarKueri.error.info, tertahan, sisa, onUlang: () => daftarKueri.refetch(),
    });
  } else if (!daftar || (kueri.isLoading && !ringkasan)) {
    isi = <Rangka />;
  } else if (daftar.bulan.length === 0) {
    isi = (
      <section className="kt lb-c">
        <div className="kx-ok">
          <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
          <b>Belum ada laporan bulanan</b>
          <span>Laporan pertama muncul setelah pemindaian gerbang atau absensi mata pelajaran tercatat. Bulan yang punya laporan akan tampil di sini.</span>
        </div>
      </section>
    );
  } else if (tanpaSemester) {
    isi = (
      <section className="kt lb-c">
        <div className="kx-ok">
          <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
          <b>Laporan bulan ini belum bisa disusun</b>
          <span>{galat.pesan}</span>
        </div>
      </section>
    );
  } else if (!ringkasan) {
    isi = susunKartuGalat({
      galat: galat ?? { jenis: 'galat_server', pesan: '', bisaCobaLagi: true }, tertahan, sisa, onUlang: () => kueri.refetch(),
    });
  } else {
    isi = (
      <>
        {galat && (
          <>
            <GalatKp judul="Ringkasan belum bisa diperbarui" pesan={galat.pesan} onUlang={galat.bisaCobaLagi && !tertahan ? () => kueri.refetch() : undefined} />
            <p className="kx-fo" role="status">{PESAN_TERSIMPAN}</p>
          </>
        )}
        <div className="lb-ag">
          <div className="lb-am">
            <KartuRingkasanBulanan ringkasan={ringkasan} onPergi={gulirKe} />
            <TemuanBulanan ringkasan={ringkasan} />
          </div>
          <UnduhBulanan
            ringkasan={ringkasan}
            lampiran={lampiran}
            onUbahLampiran={ubahLampiran}
            unduhan={unduhan}
            sisaTenggat={sisa}
            bisaUnduh={bisaUnduh}
            onUnduh={unduh}
          />
        </div>
      </>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan={SUB}>
      <div className="ct kx">
        <div className="kepala lb-kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub"><span>{SUB}</span></div>
          </div>
          <div className="kx-acts lb-act">
            {daftar && bulan && (
              <PilihBulan userId={userId} daftar={daftar} bulan={bulan} keterangan={keteranganBulan()} onPilih={pilihBulan} />
            )}
          </div>
        </div>
        <div className="vh" role="status">{ringkasan ? `Menampilkan laporan ${ringkasan.label}` : ''}</div>
        <div className="lb lb-anim" key={bulan ?? 'kosong'}>{isi}</div>
      </div>
    </HalamanKepsek>
  );
};

export default LaporanBulananPage;
