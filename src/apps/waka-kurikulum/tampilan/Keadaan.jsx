// Keadaan bersama, ditambah keadaan "belum ada penugasan guru" milik halaman perangkat ajar Waka.
import { KeadaanKosong } from '../../../components/ui/Keadaan.jsx';

export { Rangka, KeadaanMuat, KeadaanGagal, KeadaanKosong, BannerArsip } from '../../../components/ui/Keadaan.jsx';

export const KartuTanpaPenugasan = () => (
  <section className="kt">
    <KeadaanKosong
      judul="Belum ada penugasan guru di semester ini"
      teks="Perangkat ajar yang perlu dipantau muncul setelah Admin Sekolah mengisi penugasan mata pelajaran."
    />
  </section>
);
