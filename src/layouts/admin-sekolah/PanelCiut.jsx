// Panel melayang di samping menu ciut: anak satu induk, dengan judul kelompok untuk tingkat ketiga.
import { useLayoutEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Portal } from '@mui/material';
import { jumlahSimpul } from './jejakMenu.js';
import { Angka, ButirPanel, JudulPanel, KepalaPanel, Panel } from './gayaMenu.js';

const ID_JUDUL = 'menu-panel-judul';

/** `jangkar`: tombol induk di menu. `fokus`: dibuka lewat klik atau papan ketik, jadi fokus masuk ke butir pertama. */
const PanelCiut = ({ induk, jangkar, fokus, idAktif, persis, hitungan, onPilih, onTutup, onArahkan, onTinggalkan }) => {
  // Portal memasang isinya sesudah efek pertama: ukur dan fokuskan begitu simpulnya ada.
  const [akar, setAkar] = useState(null);
  const [posisi, setPosisi] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!akar) return;
    const tombol = jangkar.getBoundingClientRect();
    setPosisi({ left: tombol.right + 10, top: Math.max(12, Math.min(tombol.top, window.innerHeight - akar.offsetHeight - 12)) });
  }, [akar, jangkar, induk]);

  useLayoutEffect(() => {
    if (akar && fokus) akar.querySelector('a')?.focus({ preventScroll: true });
  }, [akar, fokus, induk]);

  const tombol = (e) => {
    const daftar = Array.from(akar.querySelectorAll('a'));
    const i = daftar.indexOf(document.activeElement);
    if (e.key === 'Escape' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      onTutup(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      daftar[(i + 1) % daftar.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      daftar[(i - 1 + daftar.length) % daftar.length].focus();
    } else if (e.key === 'Tab') {
      // Fokus dikembalikan ke induk lebih dulu, jadi Tab bawaan melanjutkan dari sana.
      onTutup(true);
    }
  };

  const butir = (item, dalam) => {
    const angka = jumlahSimpul(item, hitungan);
    return (
      <ButirPanel
        key={item.id}
        to={item.href}
        dalam={dalam}
        aria-current={item.id === idAktif ? (persis ? 'page' : 'true') : undefined}
        onClick={() => {
          onPilih();
          onTutup(false);
        }}
      >
        <span data-teks>{item.title}</span>
        {angka > 0 && <Angka aria-label={`${angka} menunggu`}>{angka}</Angka>}
      </ButirPanel>
    );
  };

  return (
    <Portal>
      <Panel
        ref={setAkar}
        data-panel-menu
        role="group"
        aria-labelledby={ID_JUDUL}
        style={posisi}
        onKeyDown={tombol}
        onMouseEnter={onArahkan}
        onMouseLeave={onTinggalkan}
      >
        <KepalaPanel id={ID_JUDUL}>{induk.title}</KepalaPanel>
        {induk.children.map((anak) => (anak.children ? (
          <div key={anak.id}>
            <JudulPanel>{anak.title}</JudulPanel>
            {anak.children.map((cucu) => butir(cucu, true))}
          </div>
        ) : butir(anak, false)))}
      </Panel>
    </Portal>
  );
};

PanelCiut.propTypes = {
  induk: PropTypes.object.isRequired,
  jangkar: PropTypes.object.isRequired,
  fokus: PropTypes.bool.isRequired,
  idAktif: PropTypes.string,
  persis: PropTypes.bool.isRequired,
  hitungan: PropTypes.object,
  onPilih: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onArahkan: PropTypes.func.isRequired,
  onTinggalkan: PropTypes.func.isRequired,
};

export default PanelCiut;
