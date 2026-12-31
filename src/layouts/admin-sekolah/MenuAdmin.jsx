// Menu samping bertingkat (1, 2, dan 3 tingkat): akordeon, lencana yang naik ke induk, panel melayang saat ciut, dan
// papan ketik (panah atas dan bawah, kanan membuka, kiri menutup atau ke induk, Home dan End).
import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Tooltip } from '@mui/material';
import { IconChevronDown } from '@tabler/icons-react';
import { usePertahankanFokusMenu } from 'src/layouts/full/vertical/sidebar/fokusMenu';
import { kelompokkanMenu } from './kelompokMenu.js';
import { alihBuka, bukaJejak, jejakMenu, jejakSimpul, jumlahSimpul } from './jejakMenu.js';
import PanelCiut from './PanelCiut.jsx';
import { Angka, Daftar, GarisGrup, Gulir, LabelGrup, Lencana, Tautan, Tombol } from './gayaMenu.js';

const JEDA_BUKA_MS = 120;
const JEDA_TUTUP_MS = 220;

const tandaMenu = (menu) => menu.map((item) => `${item.id ?? item.subheader}[${tandaMenu(item.children ?? [])}]`).join('|');

/** Nama menu yang terpotong (atau tersembunyi saat ciut) muncul sebagai tooltip. */
// Tooltip selalu membungkus (judul kosong bila tidak perlu): melepas pembungkus akan memasang ulang tombol.
const Berlabel = ({ label, selalu, redam, children }) => {
  const [judul, setJudul] = useState('');
  const periksa = (e) => {
    const teks = e.currentTarget.querySelector('[data-teks]');
    setJudul(selalu || (teks && teks.scrollWidth > teks.clientWidth + 1) ? label : '');
  };
  return (
    <Tooltip title={redam ? '' : judul} placement="top" enterDelay={350} disableInteractive>
      <span style={{ display: 'block' }} onMouseOver={periksa} onFocus={periksa}>{children}</span>
    </Tooltip>
  );
};
Berlabel.propTypes = {
  label: PropTypes.string.isRequired, selalu: PropTypes.bool, redam: PropTypes.bool, children: PropTypes.element.isRequired,
};

const Simpul = ({ item, tingkat, induk, konteks }) => {
  const { ciut, laci, buka, idJejak, idAktif, persis, hitungan, panel, onAlih, onPilih, onArahkan, onTinggalkan } = konteks;
  const punyaAnak = Array.isArray(item.children);
  const terbuka = punyaAnak && !ciut && buka.has(item.id);
  const Ikon = item.icon;
  const angka = jumlahSimpul(item, hitungan);
  const nama = angka ? `${item.title}, ${angka} menunggu` : item.title;
  const keterangan = !punyaAnak && hitungan?.[item.href]?.teks ? hitungan[item.href] : null;

  const isi = (
    <>
      {tingkat === 1 && Ikon && <Ikon size={20} stroke={1.6} aria-hidden="true" data-ikon />}
      {!ciut && <span data-teks>{item.title}</span>}
      {angka > 0 && !punyaAnak && !ciut && <Angka aria-label={`${angka} menunggu`}>{angka}</Angka>}
      {keterangan && !ciut && <Angka aria-label={keterangan.label}>{keterangan.teks}</Angka>}
      {angka > 0 && punyaAnak && !terbuka && (
        tingkat === 1
          ? <Lencana ciut={ciut} aria-label={`${angka} menunggu`}>{angka}</Lencana>
          : <Angka aria-label={`${angka} menunggu`}>{angka}</Angka>
      )}
      {punyaAnak && !ciut && <IconChevronDown size={16} stroke={2} aria-hidden="true" data-panah />}
    </>
  );
  const bersama = { tingkat, ciut, laci, 'data-nav-id': item.id, 'data-induk': induk };

  if (!punyaAnak) {
    const aktif = item.id === idAktif;
    return (
      <li>
        <Berlabel label={item.title} selalu={ciut} redam={Boolean(panel)}>
          <Tautan
            {...bersama}
            to={item.href}
            onClick={onPilih}
            aria-current={aktif ? (persis ? 'page' : 'true') : undefined}
            aria-label={ciut ? item.title : undefined}
          >
            {isi}
          </Tautan>
        </Berlabel>
      </li>
    );
  }

  const idAnak = `menu-anak-${item.id}`;
  return (
    <li>
      <Berlabel label={item.title} redam={Boolean(panel)}>
        <Tombol
          {...bersama}
          type="button"
          jalur={idJejak.has(item.id)}
          data-induk-menu
          aria-expanded={ciut ? panel?.id === item.id : terbuka}
          aria-haspopup={ciut ? 'true' : undefined}
          aria-controls={ciut ? undefined : idAnak}
          aria-label={ciut ? nama : undefined}
          onClick={(e) => onAlih(item, e.currentTarget)}
          onMouseEnter={ciut ? (e) => onArahkan(item, e.currentTarget) : undefined}
          onMouseLeave={ciut ? onTinggalkan : undefined}
        >
          {isi}
        </Tombol>
      </Berlabel>
      {!ciut && (
        <Daftar id={idAnak} tingkat={tingkat + 1} hidden={!terbuka}>
          {item.children.map((anak) => (
            <Simpul key={anak.id} item={anak} tingkat={tingkat + 1} induk={item.id} konteks={konteks} />
          ))}
        </Daftar>
      )}
    </li>
  );
};

Simpul.propTypes = {
  item: PropTypes.object.isRequired, tingkat: PropTypes.number.isRequired, induk: PropTypes.string, konteks: PropTypes.object.isRequired,
};

/** `minta`: `{ id }` induk yang diminta dibuka dari jejak halaman; `onMintaSelesai` sesudah dilayani. */
export const DaftarMenuAdmin = ({
  menuItems, ciut = false, laci = false, jalur, hitungan, onPilih, minta = null, onMintaSelesai, label = 'Menu admin sekolah',
}) => {
  const akar = useRef(null);
  const pengatur = useRef(null);
  const fokusBerikut = useRef(null);
  const { simpul, persis } = jejakMenu(menuItems, jalur);
  const kunciJejak = simpul.map((n) => n.id).join('|');
  const [buka, setBuka] = useState(() => new Set(simpul.map((n) => n.id)));
  const [panel, setPanel] = useState(null);
  // Salinan `panel` yang terbaca seketika: fokus dipindahkan di luar updater state.
  const panelRef = useRef(null);
  const ubahPanel = useCallback((nilai) => {
    panelRef.current = nilai;
    setPanel(nilai);
  }, []);
  const jalurSebelumnya = useRef(jalur);
  const sudahGulir = useRef(null);
  usePertahankanFokusMenu(akar, tandaMenu(menuItems));

  // Pindah halaman membuka jalurnya saja; menu yang disusun ulang di halaman yang sama tidak menutup apa pun.
  useEffect(() => {
    const ids = kunciJejak ? kunciJejak.split('|') : [];
    if (jalurSebelumnya.current !== jalur) {
      jalurSebelumnya.current = jalur;
      setBuka(new Set(ids));
      ubahPanel(null);
    } else {
      setBuka((lama) => (ids.every((id) => lama.has(id)) ? lama : new Set([...lama, ...ids])));
    }
  }, [jalur, kunciJejak, ubahPanel]);

  const tombolMenu = useCallback((id) => (
    akar.current?.querySelector(`[data-nav-id="${id}"]`) ?? null
  ), []);
  const batalkanJeda = () => clearTimeout(pengatur.current);
  const tutupPanel = useCallback((kembali) => {
    clearTimeout(pengatur.current);
    const lama = panelRef.current;
    // Sinkron, sebelum panel dilepas: Tab bawaan peramban melanjutkan dari induknya.
    if (lama && kembali) lama.jangkar.focus();
    ubahPanel(null);
  }, [ubahPanel]);
  const bukaPanel = (item, jangkar, fokus) => {
    batalkanJeda();
    ubahPanel({ id: item.id, jangkar, fokus });
  };
  const tinggalkan = () => {
    batalkanJeda();
    pengatur.current = setTimeout(() => ubahPanel(null), JEDA_TUTUP_MS);
  };
  useEffect(() => () => clearTimeout(pengatur.current), []);

  const atas = kelompokkanMenu(menuItems).flatMap((g) => g.items);
  const alih = (item, tombol) => {
    if (ciut) {
      if (panel?.id === item.id) tutupPanel(true);
      else bukaPanel(item, tombol, true);
      return;
    }
    const jejak = jejakSimpul(atas, item.id);
    const saudara = jejak.length > 1 ? jejak[jejak.length - 2].children : atas;
    setBuka((lama) => alihBuka(lama, item, saudara));
  };

  // Induk yang diklik di jejak halaman: dibuka dan difokuskan (menu ciut: panelnya).
  useEffect(() => {
    if (!minta) return;
    const jejak = jejakSimpul(atas, minta.id);
    if (jejak.length) {
      if (ciut) {
        const jangkar = tombolMenu(jejak[0].id);
        if (jangkar) bukaPanel(jejak[0], jangkar, true);
      } else {
        setBuka((lama) => bukaJejak(lama, jejak, atas));
        fokusBerikut.current = minta.id;
      }
    }
    onMintaSelesai?.();
    // Hanya permintaan baru yang dilayani.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minta]);

  // Peramban menolak fokus pada daftar yang masih tersembunyi: tunggu render sesudah induknya terbuka.
  useEffect(() => {
    if (!fokusBerikut.current) return;
    const tombol = tombolMenu(fokusBerikut.current);
    if (tombol?.closest('[hidden]')) return;
    tombol?.focus();
    fokusBerikut.current = null;
  });

  useEffect(() => {
    if (!ciut) ubahPanel(null);
  }, [ciut, ubahPanel]);

  useEffect(() => {
    if (!panel) return undefined;
    const tekan = (e) => {
      if (!e.target.closest?.('[data-panel-menu], [data-induk-menu]')) tutupPanel(false);
    };
    // Fokus hanya kembali ke induk bila tadinya di dalam panel: panel yang dibuka kursor tidak merampas fokus.
    const esc = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      tutupPanel(Boolean(document.activeElement?.closest?.('[data-panel-menu]')));
    };
    const ubahLayar = () => tutupPanel(false);
    document.addEventListener('mousedown', tekan);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', ubahLayar);
    return () => {
      document.removeEventListener('mousedown', tekan);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('resize', ubahLayar);
    };
  }, [panel, tutupPanel]);

  // Halaman yang sedang dibuka terlihat walau menunya panjang. Sekali per halaman, dan baru sesudah induknya terbuka.
  useEffect(() => {
    if (sudahGulir.current === kunciJejak) return;
    const aktif = akar.current?.querySelector('[aria-current]');
    if (!aktif || aktif.closest('[hidden]')) return;
    sudahGulir.current = kunciJejak;
    aktif.scrollIntoView?.({ block: 'nearest' });
  });

  const papanKetik = (e) => {
    const terlihat = Array.from(akar.current.querySelectorAll('[data-nav-id]')).filter((el) => !el.closest('[hidden]'));
    const i = terlihat.indexOf(document.activeElement);
    if (i < 0) return;
    const kini = terlihat[i];
    const induk = kini.hasAttribute('data-induk-menu');
    const item = jejakSimpul(atas, kini.getAttribute('data-nav-id')).at(-1);
    let tuju = null;
    if (e.key === 'ArrowDown') tuju = terlihat[Math.min(i + 1, terlihat.length - 1)];
    else if (e.key === 'ArrowUp') tuju = terlihat[Math.max(i - 1, 0)];
    else if (e.key === 'Home') [tuju] = terlihat;
    else if (e.key === 'End') tuju = terlihat[terlihat.length - 1];
    else if (e.key === 'ArrowRight' && induk) {
      if (ciut) bukaPanel(item, kini, true);
      else if (kini.getAttribute('aria-expanded') === 'false') alih(item, kini);
      else tuju = terlihat[i + 1];
    } else if (e.key === 'ArrowLeft') {
      if (induk && !ciut && kini.getAttribute('aria-expanded') === 'true') alih(item, kini);
      else tuju = tombolMenu(kini.getAttribute('data-induk'));
    } else return;
    e.preventDefault();
    tuju?.focus();
  };

  const konteks = {
    ciut,
    laci,
    buka,
    idJejak: new Set(simpul.slice(0, -1).map((n) => n.id)),
    idAktif: simpul.at(-1)?.id,
    persis,
    hitungan,
    panel,
    onAlih: alih,
    onPilih,
    onArahkan: (item, jangkar) => {
      batalkanJeda();
      pengatur.current = setTimeout(() => bukaPanel(item, jangkar, false), JEDA_BUKA_MS);
    },
    onTinggalkan: tinggalkan,
  };
  const indukPanel = panel && atas.find((item) => item.id === panel.id);

  return (
    <Gulir ref={akar} aria-label={label} onKeyDown={papanKetik}>
      {kelompokkanMenu(menuItems).map((grup, urut) => (
        <div key={grup.label ?? 'utama'}>
          {grup.label && !ciut && <LabelGrup aria-hidden="true">{grup.label}</LabelGrup>}
          {ciut && urut > 0 && <GarisGrup aria-hidden="true" />}
          <Daftar tingkat={1} aria-label={grup.label ?? 'Utama'}>
            {grup.items.map((item) => <Simpul key={item.id} item={item} tingkat={1} konteks={konteks} />)}
          </Daftar>
        </div>
      ))}
      {indukPanel && (
        <PanelCiut
          induk={indukPanel}
          jangkar={panel.jangkar}
          fokus={panel.fokus}
          idAktif={konteks.idAktif}
          persis={persis}
          hitungan={hitungan}
          onPilih={onPilih}
          onTutup={tutupPanel}
          onArahkan={batalkanJeda}
          onTinggalkan={tinggalkan}
        />
      )}
    </Gulir>
  );
};

DaftarMenuAdmin.propTypes = {
  menuItems: PropTypes.array.isRequired,
  ciut: PropTypes.bool,
  laci: PropTypes.bool,
  jalur: PropTypes.string.isRequired,
  hitungan: PropTypes.object,
  onPilih: PropTypes.func.isRequired,
  minta: PropTypes.shape({ id: PropTypes.string.isRequired }),
  onMintaSelesai: PropTypes.func,
  label: PropTypes.string,
};
