// Dialog Atur jadwal: kisi seminggu untuk satu mapel, kelas, dan pengampu. Jam yang kelas atau gurunya sudah terisi tidak
// bisa dipilih; server tetap penentu (semua baris tersimpan atau tidak sama sekali).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import Ikon from '../tampilan/IkonWaka.jsx';
import { KeadaanMuat } from '../tampilan/Keadaan.jsx';
import {
  OPSI_KUERI_DIALOG, ambilBahanKisi, kunciDialog, simpanJadwal,
} from './apiBeban.js';
import {
  barisNonKbm, cariPengampu, susunKiriman, susunKisi,
} from './aturanBeban.js';
import { Galat, KakiDialog, Subjek } from './DialogAtur.jsx';
import { useSimpan } from './useSimpan.js';

export const PESAN_PENGAMPU_TIDAK_PASTI = 'Pengampu ini tidak bisa dipastikan dari daftar penugasan. Atur jadwalnya lewat menu Jadwal Pelajaran.';
export const PESAN_TANPA_JAM = 'Belum ada jam pelajaran yang diatur. Atur lewat menu Kalender dan Waktu.';
export const PESAN_TANPA_JAM_ADMIN = 'Belum ada jam pelajaran yang diatur. Atur lewat menu Waktu.';

export const Sel = ({ sel, nama, dipilih, onBalik }) => {
  if (sel.jenis === 'kosong') {
    return (
      <button type="button" className="at-c" aria-pressed={dipilih} aria-label={`${nama}, ${dipilih ? 'dipilih' : 'kosong'}`} onClick={onBalik}>
        {dipilih && <Ikon nama="check" s={14} w={2.4} />}
        {dipilih ? 'Dipilih' : 'Kosong'}
      </button>
    );
  }
  if (sel.jenis === 'tidak_ada') return <span className="at-c at-no"><span className="vh">{`${nama}, tidak ada jam`}</span></span>;
  return (
    <span className="at-c at-x" title={sel.rinci ?? sel.teks}>
      <span className="vh">{`${nama}, `}</span>
      {sel.teks}
    </span>
  );
};
Sel.propTypes = {
  sel: PropTypes.shape({ jenis: PropTypes.string, teks: PropTypes.string, rinci: PropTypes.string }).isRequired,
  nama: PropTypes.string.isRequired, dipilih: PropTypes.bool.isRequired, onBalik: PropTypes.func.isRequired,
};

export const Kisi = ({ kisi, dipilih, onBalik }) => {
  const [hari, setHari] = useState(0);
  const kolom = Math.min(hari, kisi.hari.length - 1);
  const pasang = (b, s, i) => (
    <Sel sel={s} nama={`${kisi.hari[i].nama} jam ${b.nomor}`} dipilih={dipilih.has(s.kunci)} onBalik={() => onBalik(s.kunci)} />
  );
  const jumlah = (i) => kisi.baris.filter((b) => !b.jeda && dipilih.has(b.sel[i].kunci)).length;
  return (
    <>
      <table className="at-gr">
        <thead>
          <tr>
            <th className="w" scope="col">Jam</th>
            {kisi.hari.map((h) => <th key={h.id} scope="col">{h.nama}</th>)}
          </tr>
        </thead>
        <tbody>
          {kisi.baris.map((b) => (b.jeda ? (
            <tr key={b.kunci} className="at-is"><td colSpan={kisi.hari.length + 1}>{b.teks}</td></tr>
          ) : (
            <tr key={b.kunci}>
              <th className="w" scope="row">
                <b>{b.nomor}</b>
                {b.rentang}
              </th>
              {b.sel.map((s, i) => <td key={s.kunci}>{pasang(b, s, i)}</td>)}
            </tr>
          )))}
        </tbody>
      </table>
      {/* Ponsel: satu hari per tampilan. */}
      <div className="at-hr" role="tablist" aria-label="Hari" style={{ gridTemplateColumns: `repeat(${kisi.hari.length}, minmax(0, 1fr))` }}>
        {kisi.hari.map((h, i) => (
          <button key={h.id} type="button" role="tab" aria-selected={i === kolom} onClick={() => setHari(i)}>
            {h.nama.slice(0, 3)}
            <small>{jumlah(i) ? `${jumlah(i)} JP` : ''}</small>
          </button>
        ))}
      </div>
      <div className="at-hl">
        {kisi.baris.filter((b) => !b.jeda && b.sel[kolom].jenis !== 'tidak_ada').map((b) => (
          <div key={b.kunci} className="at-hb">
            <span>
              <b>{`Jam ${b.nomor}`}</b>
              {b.rentang}
            </span>
            {pasang(b, b.sel[kolom], kolom)}
          </div>
        ))}
      </div>
    </>
  );
};
Kisi.propTypes = {
  kisi: PropTypes.shape({ hari: PropTypes.array, baris: PropTypes.array }).isRequired,
  dipilih: PropTypes.instanceOf(Set).isRequired,
  onBalik: PropTypes.func.isRequired,
};

const DialogJadwal = ({
  target, jpGuru, userId, semesterSusun, admin = false, onTutup, onBerhasil,
}) => {
  const [dipilih, setDipilih] = useState(() => new Set());
  const bahan = useQuery({
    queryKey: kunciDialog(userId, 'kisi', semesterSusun, target.kelasId, target.guruId),
    queryFn: ({ signal }) => ambilBahanKisi(axiosInstance, { semesterSusun, kelasId: target.kelasId, guruId: target.guruId }, signal),
    ...OPSI_KUERI_DIALOG,
  });
  const kisi = bahan.data ? susunKisi(bahan.data) : null;
  const guruMapelId = bahan.data ? cariPengampu(bahan.data.pengampu, { offeringId: target.offeringId, guruId: target.guruId, nama: target.guru }) : null;
  // Sel yang sesudah muat ulang tidak lagi kosong tidak ikut dihitung maupun dikirim.
  const pilihan = kisi ? susunKiriman(kisi, dipilih, { offeringId: target.offeringId, guruMapelId }) : { jadwal: [] };
  const n = pilihan.jadwal.length;
  const { simpan, sibuk, galat } = useSimpan(
    // Jam bukan pelajaran ikut dikirim tetapi tidak dihitung sebagai JP.
    () => simpanJadwal(axiosInstance, { kiriman: { jadwal: [...pilihan.jadwal, ...barisNonKbm(bahan.data)] }, semesterSusun }),
    () => onBerhasil(n),
  );
  const balik = (kunci) => setDipilih((lama) => {
    const baru = new Set(lama);
    if (!baru.delete(kunci)) baru.add(kunci);
    return baru;
  });

  let isi;
  if (bahan.isError) isi = <Galat pesan="Jam pelajaran dan jadwal belum dapat dimuat." onUlang={() => bahan.refetch()} />;
  else if (!kisi) isi = <KeadaanMuat teks="Memuat jadwal" />;
  else if (guruMapelId === null) isi = <Galat pesan={PESAN_PENGAMPU_TIDAK_PASTI} />;
  else if (!kisi.hari.length) isi = <p className="at-kos">{admin ? PESAN_TANPA_JAM_ADMIN : PESAN_TANPA_JAM}</p>;
  else {
    isi = (
      <div className="at-f">
        <span className="at-h">Ketuk jam kosong untuk memilih</span>
        <Kisi kisi={kisi} dipilih={dipilih} onBalik={balik} />
      </div>
    );
  }

  return (
    <KerangkaDialog
      buka
      garis
      lebar={820}
      kelas="at-d at-l"
      sibuk={sibuk}
      onTutup={onTutup}
      judul="Atur jadwal"
      sub="Berlaku untuk semester yang sedang ditampilkan"
      kaki={(
        <KakiDialog
          keterangan={n ? `${n} JP dipilih` : 'Belum ada jam dipilih'}
          label="Simpan jadwal"
          boleh={n > 0 && guruMapelId !== null}
          sibuk={sibuk}
          onSimpan={simpan}
          onTutup={onTutup}
        />
      )}
    >
      <Subjek mapel={target.mapel} kelas={target.kelas} status="Belum masuk jadwal" guru={target.guru} jp={jpGuru} />
      {galat && <Galat pesan={galat} />}
      {isi}
    </KerangkaDialog>
  );
};

DialogJadwal.propTypes = {
  target: PropTypes.shape({
    mapel: PropTypes.string, kelas: PropTypes.string, guru: PropTypes.string,
    offeringId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    guruId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  }).isRequired,
  jpGuru: PropTypes.number,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterSusun: PropTypes.string.isRequired,
  admin: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogJadwal;
