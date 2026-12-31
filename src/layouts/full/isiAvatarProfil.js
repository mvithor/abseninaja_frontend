// Isi avatar profil kerangka lama. Admin kantin dan Super Admin memakai inisial nama (sama dengan bilah atas admin
// sekolah); peran lain tetap memakai `fotoContoh`.
import { inisial } from '../admin-sekolah/gayaBersama.js';
import { peranDirapikan } from '../../store/customizer/tampilanPeran.js';

const GAYA_INISIAL = Object.freeze({ bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.8125rem', fontWeight: 700 });

export default function isiAvatarProfil(user, fotoContoh) {
  if (!peranDirapikan(user?.role)) return { src: fotoContoh };
  return { children: inisial(user?.name || 'Pengguna'), sx: GAYA_INISIAL, 'aria-hidden': true };
}
