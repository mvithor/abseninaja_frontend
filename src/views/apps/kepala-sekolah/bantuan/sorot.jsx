// Teks dengan kata cari yang disorot (rancangan `hl`): bagian yang cocok dibungkus <mark>. Fungsi biasa, bukan komponen,
// supaya hasilnya ikut terbaca saat induknya dirender.
import { potongSorot } from 'src/apps/kepala-sekolah/aturanBantuan';

const sorot = (teks, kata) => potongSorot(teks, kata).map((p, urut) => (
  p.cocok ? <mark key={urut}>{p.teks}</mark> : <span key={urut}>{p.teks}</span>
));

export default sorot;
