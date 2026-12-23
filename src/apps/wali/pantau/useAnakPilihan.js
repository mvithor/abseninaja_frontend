import { useSearchParams } from 'react-router-dom';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { adaPilihAnak } from 'src/apps/wali/dasbor/dataBeranda';

/**
 * Anak terpilih untuk Nilai, Ekskul, dan Prestasi. Daftarnya sama (dan secache) dengan Beranda; hanya server yang
 * mengumumkan wali-pilih-anak-v1 yang boleh dikirimi `siswa_id`. `param` diteruskan ke hook data: di server lama isinya
 * membuat permintaan tetap seperti sebelumnya, dan `anak` kosong karena server yang menentukan anaknya.
 */
const useAnakPilihan = () => {
  const [sp, setSp] = useSearchParams();
  const q = useNamaAnakBeranda();
  const daftar = (q.data?.data || []).map((a) => ({
    id: a.siswa_id, nama: a.nama_siswa, sekolah: a.nama_sekolah, zona: a.timezone_sekolah, asli: a,
  }));
  const fitur = adaPilihAnak(q.data);
  const anak = fitur ? daftar.find((a) => a.id === sp.get('anak')) || daftar[0] || null : null;
  const tanpaAnak = fitur && !daftar.length;
  // Galat daftar anak tidak menahan halaman (permintaannya seperti server lama), kecuali alamat menyebut satu anak:
  // tanpa daftarnya, server akan memilih anak sendiri dan datanya terbaca sebagai milik anak yang diminta.
  const galat = sp.get('anak') && q.isError && !q.data ? q : null;
  const siap = !q.isPending && !tanpaAnak && !galat;
  // Nama sekolah di bawah nama anak hanya bila anak-anaknya tidak sesekolah.
  const bedaSekolah = new Set(daftar.map((a) => a.sekolah)).size > 1;
  const pilihan = daftar.map((a) => ({ id: a.id, nama: a.nama, sub: bedaSekolah ? a.sekolah : undefined }));
  // Saringan dan halaman milik anak sebelumnya tidak ikut terbawa.
  const pilih = (id) => setSp({ anak: id }, { replace: true });
  return { daftar, pilihan, pilih, fitur, anak, tanpaAnak, galat, param: { fitur, siswaId: anak?.id ?? null, aktif: siap } };
};

export default useAnakPilihan;
