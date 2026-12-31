// "Di halaman ini" (rancangan hbOptB, aside .hb-toc): tautan ke tiap butir, dan butir yang sedang dibaca ditandai saat menggulir.
// Tombol "Laporkan angka" pada rancangan tidak dibuat: tidak ada jalur laporan di server.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import sorot from './sorot.jsx';
import { BENTUK_KELOMPOK } from './bentukBantuan.js';
import 'src/apps/kepala-sekolah/desain/hb.css';

const BATAS_ATAS = 140;

const DaftarIsiBantuan = ({ kelompok, kata = '' }) => {
  const [aktif, setAktif] = useState(null);
  const urut = kelompok.flatMap((k) => k.butir.map((b) => `hb-e-${b.id}`)).join('|');

  useEffect(() => {
    const ids = urut ? urut.split('|') : [];
    const baca = () => {
      let kini = ids[0] ?? null;
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= BATAS_ATAS) kini = id;
      });
      setAktif(kini);
    };
    baca();
    window.addEventListener('scroll', baca, { passive: true });
    return () => window.removeEventListener('scroll', baca);
  }, [urut]);

  return (
    <aside className="hb-toc" aria-label="Di halaman ini">
      <div className="kt">
        <b>Di halaman ini</b>
        {kelompok.map((k) => (
          <div key={k.kunci}>
            <div className="g">{k.judul}</div>
            <ul>
              {k.butir.map((b) => {
                const id = `hb-e-${b.id}`;
                return <li key={b.id}><a href={`#${id}`} className={aktif === id ? 'on' : undefined}>{sorot(b.judul, kata)}</a></li>;
              })}
            </ul>
          </div>
        ))}
      </div>
    </aside>
  );
};

DaftarIsiBantuan.propTypes = { kelompok: BENTUK_KELOMPOK.isRequired, kata: PropTypes.string };

export default DaftarIsiBantuan;
