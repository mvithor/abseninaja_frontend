// Foto profil murid dan pegawai; inisial bila tidak ada atau gagal dimuat. Dekoratif: namanya selalu tertulis di
// sebelahnya. Alamat foto hanya dipakai sebagai `src`, tidak disimpan atau dicatat di mana pun.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Avatar, Box } from '@mui/material';
import { inisial, urlFoto } from './gayaBersama.js';

const AvatarOrang = ({ nama, fotoUrl, ukuran = 36 }) => {
  // Disimpan per alamat, jadi alamat baru dicoba lagi.
  const [gagal, setGagal] = useState(null);
  const src = urlFoto(fotoUrl);
  return (
    // `<img>` dipasang sendiri, bukan lewat `src` Avatar: Avatar memuat gambarnya langsung sehingga `lazy` tidak berlaku.
    <Avatar
      aria-hidden
      sx={(t) => ({
        width: ukuran, height: ukuran, flexShrink: 0, fontSize: '0.75rem', fontWeight: 600,
        bgcolor: t.admin.warna.avatarLunakLatar, color: t.admin.warna.avatarLunakTeks,
      })}
    >
      {src && gagal !== src
        // Selagi dimuat hanya latar yang tampak, supaya inisial tidak berkedip lalu diganti foto.
        ? <Box component="img" loading="lazy" decoding="async" alt="" src={src} onError={() => setGagal(src)} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : inisial(nama)}
    </Avatar>
  );
};

AvatarOrang.propTypes = { nama: PropTypes.string, fotoUrl: PropTypes.string, ukuran: PropTypes.number };

export default AvatarOrang;
