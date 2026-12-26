// Bagian bersama layar Penyusunan Jadwal (Waka Kurikulum dan Admin Sekolah): bingkai halaman berkepala, tombol aksi
// berikon, blok subjek dialog, dan kaki dialog.
import { useContext } from 'react';
import PropTypes from 'prop-types';
import PageContainer from '../../../components/container/PageContainer.jsx';
import Bingkai from '../../../components/ui/Bingkai.jsx';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import Ikon from '../../../components/ui/Ikon.jsx';
import KepalaHalaman from '../../../components/ui/KepalaHalaman.jsx';
import { KonteksPilihSemester } from '../../../portals/konteksLayar.js';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import Langkah from './Langkah.jsx';
import './jadwal.css';

export const IKON_MATA = 'M3 12c2.4-4 5.4-6 9-6s6.6 2 9 6c-2.4 4-5.4 6-9 6s-6.6-2-9-6M10 12a2 2 0 1 0 4 0a2 2 0 0 0-4 0';

export const IKON_PENSIL = 'M4 20h4L18.5 9.5a2.83 2.83 0 0 0-4-4L4 16v4M13.5 6.5l4 4';

/** `langkah`: layar yang sedang dibuka pada penanda 1 sampai 4; kosong = tanpa penanda dan tanpa spanduk. */
export const HalamanPenyusunan = ({ judul, keterangan, langkah, children }) => {
  const [pemilih, spanduk] = useContext(KonteksPilihSemester) ?? [];
  return (
    <PageContainer title={judul} description={keterangan}>
      <Bingkai kelas="js-hal">
        <PenyediaToast>
          <div className="js-ct">
            <KepalaHalaman judul={judul} sub={[keterangan]}>
              {pemilih && <div className="js-sm">{pemilih}</div>}
            </KepalaHalaman>
            {spanduk}
            {langkah && <Langkah aktif={langkah} />}
            {children}
          </div>
        </PenyediaToast>
      </Bingkai>
    </PageContainer>
  );
};
HalamanPenyusunan.propTypes = {
  judul: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, langkah: PropTypes.string,
  children: PropTypes.node,
};

export const Info = ({ jenis = '', peran, children }) => (
  <p className={`js-info ${jenis}`.trim()} role={peran}>
    <Ikon nama="info" />
    <span>{children}</span>
  </p>
);
Info.propTypes = { jenis: PropTypes.string, peran: PropTypes.string, children: PropTypes.node.isRequired };

export const AksiIkon = ({ ikon, d, label, onClick, disabled }) => (
  <button type="button" className="js-ab" onClick={onClick} aria-label={label} title={label} disabled={disabled}>
    <Ikon nama={ikon} d={d} s={16} w={1.8} />
  </button>
);
AksiIkon.propTypes = {
  ikon: PropTypes.string, d: PropTypes.string, label: PropTypes.string.isRequired, onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

export const TombolUtama = ({ onClick, children }) => (
  <button type="button" className="dabt utama js-add" onClick={onClick}>
    <Ikon nama="tambah" w={2} />
    {children}
  </button>
);
TombolUtama.propTypes = { onClick: PropTypes.func.isRequired, children: PropTypes.node.isRequired };

export const Subjek = ({ judul, anak, ikon = 'buku' }) => (
  <div className="js-sb">
    <i aria-hidden="true"><Ikon nama={ikon} s={20} /></i>
    <span><b>{judul}</b><span>{anak}</span></span>
  </div>
);
Subjek.propTypes = { judul: PropTypes.node.isRequired, anak: PropTypes.node.isRequired, ikon: PropTypes.string };

/** Dialog rancangan penyusunan jadwal: 600 px (atau `lebar`), kepala bergaris, lembar bawah di ponsel. */
export const DialogJadwal = ({ lebar = 600, ...lain }) => (
  <KerangkaDialog buka garis kelas="js-d" lebar={lebar} {...lain} />
);
DialogJadwal.propTypes = { lebar: PropTypes.number };

export const TombolBatal = ({ onClick, disabled, teks = 'Batal' }) => (
  <button type="button" className="dabt polos js-batal" onClick={onClick} disabled={disabled}>{teks}</button>
);
TombolBatal.propTypes = { onClick: PropTypes.func.isRequired, disabled: PropTypes.bool, teks: PropTypes.string };

/** Kaki baku: aksi di kiri, keterangan, Batal, lalu tombol utama. */
export const KakiDialog = ({
  kiri, keterangan, onBatal, onSimpan, teks = 'Simpan', bahaya, sibuk, bisa = true,
}) => (
  <>
    {kiri}
    {keterangan && <span className="js-n" role="status">{keterangan}</span>}
    <TombolBatal onClick={onBatal} disabled={sibuk} />
    <button type="button" className={`dabt ${bahaya ? 'tg-bahaya' : 'utama'}`} onClick={onSimpan} disabled={sibuk || !bisa}>
      {sibuk ? 'Menyimpan...' : teks}
    </button>
  </>
);
KakiDialog.propTypes = {
  kiri: PropTypes.node, keterangan: PropTypes.string, onBatal: PropTypes.func.isRequired, onSimpan: PropTypes.func.isRequired,
  teks: PropTypes.string, bahaya: PropTypes.bool, sibuk: PropTypes.bool, bisa: PropTypes.bool,
};

/** Galat di dalam dialog; tetap tampil sampai dialog ditutup atau dicoba lagi. */
export const GalatDialog = ({ pesan }) => (pesan ? <Info jenis="salah" peran="alert">{pesan}</Info> : null);
GalatDialog.propTypes = { pesan: PropTypes.string };

/** Pilihan yang membuka daftar di bawahnya. `terkunci` = tampil bergembok tanpa daftar. */
export const Pilih = ({ judul, teks, buka = false, onBuka, terkunci, children }) => (
  <div className="js-f">
    <span className="js-h">{judul}</span>
    <button
      type="button" className={terkunci ? 'js-pb mati' : 'js-pb'} aria-expanded={terkunci ? undefined : buka}
      aria-label={terkunci ? `${judul}: ${teks}, terkunci` : `${judul}: ${teks}`} onClick={onBuka} disabled={terkunci}
    >
      <span>{teks}</span>
      <Ikon nama={terkunci ? 'gembok' : 'chev'} w={1.8} />
    </button>
    {buka && !terkunci && <div className="js-pn">{children}</div>}
  </div>
);
Pilih.propTypes = {
  judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, buka: PropTypes.bool,
  onBuka: PropTypes.func, terkunci: PropTypes.bool, children: PropTypes.node,
};

/** Satu pilihan di daftar `Pilih`; `kotak` = boleh lebih dari satu. */
export const Butir = ({ aktif, onClick, teks, kecil, kotak }) => (
  <button type="button" className={kotak ? 'js-bt kotak' : 'js-bt'} role={kotak ? 'checkbox' : 'radio'} aria-checked={aktif} onClick={onClick}>
    <i aria-hidden="true">{kotak && aktif && <Ikon nama="check" s={14} w={2.6} />}</i>
    <span><b>{teks}</b>{kecil && <small>{kecil}</small>}</span>
  </button>
);
Butir.propTypes = {
  aktif: PropTypes.bool.isRequired, onClick: PropTypes.func.isRequired, teks: PropTypes.string.isRequired,
  kecil: PropTypes.string, kotak: PropTypes.bool,
};
