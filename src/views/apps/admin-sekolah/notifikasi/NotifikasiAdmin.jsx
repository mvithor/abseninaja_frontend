// "Lihat semua" lonceng admin sekolah: halaman Notifikasi yang sama dengan portal pegawai, dari kotak masuk admin.
import NotifikasiGuru from 'src/views/apps/guru-sekolah/NotifikasiGuru';
import { tautanNotifikasiAdmin, teksKeadaan } from 'src/apps/admin-sekolah/notifikasi/dataNotifikasiAdmin';
import { HOOK_NOTIFIKASI_ADMIN } from 'src/apps/admin-sekolah/notifikasi/useNotifikasiAdmin';

const SUMBER = Object.freeze({
  hook: HOOK_NOTIFIKASI_ADMIN,
  tautan: tautanNotifikasiAdmin,
  keadaan: teksKeadaan,
  pembaca: 'admin sekolah',
  keterangan: 'Pemberitahuan untuk admin sekolah.',
});

const NotifikasiAdmin = () => <NotifikasiGuru sumber={SUMBER} />;

export default NotifikasiAdmin;
